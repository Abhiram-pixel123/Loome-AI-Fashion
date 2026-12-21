import type { OrderStatus, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { getSettings } from '../lib/settings.js';
import { audit } from '../lib/audit.js';
import { paymentProvider } from './payments/index.js';
import { notify } from './notifications.js';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PLACED: 'Order placed', PAYMENT_CONFIRMED: 'Payment confirmed', SELLER_ACCEPTED: 'Accepted by designer',
  MATERIAL_PREPARATION: 'Material preparation', CUTTING: 'Cutting', STITCHING: 'Stitching',
  EMBROIDERY: 'Embroidery / printing', QUALITY_CHECK: 'Quality check', PACKAGING: 'Packaging',
  SHIPPED: 'Shipped', DELIVERED: 'Delivered', CANCELLED: 'Cancelled', REJECTED: 'Declined by designer',
};

/** Allowed seller transitions. EMBROIDERY is optional; ready-made items may skip production. */
export const SELLER_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  PAYMENT_CONFIRMED: ['SELLER_ACCEPTED', 'REJECTED'],
  SELLER_ACCEPTED: ['MATERIAL_PREPARATION', 'PACKAGING'],
  MATERIAL_PREPARATION: ['CUTTING'],
  CUTTING: ['STITCHING'],
  STITCHING: ['EMBROIDERY', 'QUALITY_CHECK'],
  EMBROIDERY: ['QUALITY_CHECK'],
  QUALITY_CHECK: ['PACKAGING'],
  PACKAGING: ['SHIPPED'],
  SHIPPED: ['DELIVERED'],
};

export const CUSTOMER_CANCELLABLE: OrderStatus[] = ['PLACED', 'PAYMENT_CONFIRMED'];

/**
 * Marks a payment captured and confirms its orders. Idempotent and safe
 * under concurrency: the conditional update only succeeds once.
 */
export async function capturePayment(providerOrderId: string, providerPaymentId: string, method?: string) {
  const payment = await prisma.payment.findUnique({ where: { providerOrderId }, include: { orders: { include: { items: true, seller: true } } } });
  if (!payment) throw notFound('Payment');
  if (payment.status === 'CAPTURED') return { payment, alreadyProcessed: true };
  if (payment.status !== 'CREATED') throw conflict('This payment can no longer be completed.');

  await prisma.$transaction(async (tx) => {
    const r = await tx.payment.updateMany({
      where: { id: payment.id, status: 'CREATED' },
      data: { status: 'CAPTURED', providerPaymentId, method, capturedAt: new Date() },
    });
    if (!r.count) return; // processed concurrently
    for (const order of payment.orders) {
      await tx.order.update({ where: { id: order.id }, data: { status: 'PAYMENT_CONFIRMED' } });
      await tx.productionStage.create({ data: { orderId: order.id, status: 'PAYMENT_CONFIRMED', note: 'Payment verified by server' } });
      await tx.sellerSettlement.create({
        data: { sellerId: order.sellerId, orderId: order.id, grossAmount: order.total, commissionAmount: order.commissionAmount, netAmount: order.sellerEarning },
      });
      for (const item of order.items) {
        if (item.size) {
          await tx.inventoryItem.updateMany({ where: { productId: item.productId, size: item.size, quantity: { gte: item.quantity } }, data: { quantity: { decrement: item.quantity } } });
        }
      }
      await notify(order.seller.userId, 'NEW_ORDER', 'New paid order', `Order ${order.orderNumber} is waiting for you to accept.`, `/seller/orders/${order.id}`, { tx });
      await notify(payment.userId, 'PAYMENT_CONFIRMED', 'Payment confirmed', `Payment received for order ${order.orderNumber}.`, `/orders/${order.id}`, { tx });
    }
    // Clear cart items that existed when checkout started.
    await tx.cartItem.deleteMany({ where: { userId: payment.userId, createdAt: { lte: payment.createdAt } } });
  });
  return { payment, alreadyProcessed: false };
}

export async function failPayment(paymentId: string, reason: string) {
  await prisma.$transaction(async (tx) => {
    const r = await tx.payment.updateMany({ where: { id: paymentId, status: 'CREATED' }, data: { status: 'FAILED', failureReason: reason.slice(0, 200) } });
    if (!r.count) return;
    const orders = await tx.order.findMany({ where: { paymentId } });
    for (const o of orders) {
      await tx.order.update({ where: { id: o.id }, data: { status: 'CANCELLED', cancelReason: 'Payment failed' } });
      await tx.productionStage.create({ data: { orderId: o.id, status: 'CANCELLED', note: 'Payment failed' } });
    }
  });
}

/** Full or partial refund through the gateway; reverses settlement on full refund. */
export async function refundOrder(orderId: string, reason: string, actorId: string | null, amount?: number) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { payment: true, refunds: true } });
  if (!order?.payment) throw badRequest('This order has no captured payment.');
  if (!['CAPTURED', 'PARTIALLY_REFUNDED'].includes(order.payment.status)) throw badRequest('Payment is not refundable.');
  const alreadyRefunded = order.refunds.filter((r) => r.status === 'PROCESSED').reduce((s, r) => s + r.amount, 0);
  const refundable = order.total - alreadyRefunded;
  const value = amount ?? refundable;
  if (value <= 0 || value > refundable) throw badRequest(`Refund amount must be between ₹1 and ₹${(refundable / 100).toFixed(2)}.`);

  const refund = await prisma.refund.create({ data: { paymentId: order.payment.id, orderId, amount: value, reason, initiatedById: actorId } });
  try {
    const { providerRefundId } = await paymentProvider.refund(order.payment.providerPaymentId!, value);
    await prisma.$transaction(async (tx) => {
      await tx.refund.update({ where: { id: refund.id }, data: { status: 'PROCESSED', providerRefundId, processedAt: new Date() } });
      const newRefunded = order.payment!.refundedAmount + value;
      await tx.payment.update({
        where: { id: order.payment!.id },
        data: { refundedAmount: newRefunded, status: newRefunded >= order.payment!.amount ? 'REFUNDED' : 'PARTIALLY_REFUNDED' },
      });
      if (value === refundable) {
        await tx.sellerSettlement.updateMany({ where: { orderId }, data: { status: 'REVERSED' } });
      } else {
        const s = await tx.sellerSettlement.findUnique({ where: { orderId } });
        if (s) {
          const ratio = 1 - value / order.total;
          await tx.sellerSettlement.update({ where: { id: s.id }, data: { netAmount: Math.round(s.netAmount * ratio), commissionAmount: Math.round(s.commissionAmount * ratio) } });
        }
      }
      await notify(order.customerId, 'REFUND_PROCESSED', 'Refund processed', `₹${(value / 100).toFixed(2)} has been refunded for order ${order.orderNumber}.`, `/orders/${orderId}`, { tx, email: true });
    });
    await audit(actorId, 'REFUND_PROCESSED', 'order', orderId, { amount: value, reason });
  } catch (e) {
    await prisma.refund.update({ where: { id: refund.id }, data: { status: 'FAILED' } });
    throw e;
  }
  return refund;
}

export async function addStage(tx: Prisma.TransactionClient, orderId: string, status: OrderStatus, actorId: string | null, note?: string) {
  await tx.productionStage.create({ data: { orderId, status, note, updatedById: actorId } });
}

export async function settlementEligibleAt(orderId: string, deliveredAt: Date) {
  const settings = await getSettings();
  const items = await prisma.orderItem.findMany({ where: { orderId }, select: { product: { select: { returnPolicy: true } } } });
  const custom = items.some((i) => i.product.returnPolicy === 'ALTERATION_ONLY');
  const days = custom ? settings.customAlterationWindowDays : settings.returnWindowDays;
  return new Date(deliveredAt.getTime() + days * 86_400_000);
}
