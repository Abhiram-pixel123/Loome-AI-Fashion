import { Router, raw } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { ah } from '../lib/http.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { getSettings } from '../lib/settings.js';
import { splitCommission } from '../lib/money.js';
import { audit } from '../lib/audit.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole, requireVerifiedEmail } from '../middleware/auth.js';
import { paymentProvider, mockProvider } from '../services/payments/index.js';
import { estimateDelivery, getSellerLoad, alternativeSellers } from '../services/capacity.js';
import { capturePayment, failPayment } from '../services/orders.js';
import { loadCart } from './customer.js';
import { logger } from '../lib/logger.js';

export const router = Router();

const orderNumber = () => `LM-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

/**
 * Webhook: mounted with a raw body parser so the signature is computed over
 * the exact bytes the gateway sent.
 */
export const webhookRouter = Router();
webhookRouter.post('/', raw({ type: 'application/json', limit: '1mb' }), ah(async (req, res) => {
  const signature = req.get('x-razorpay-signature') ?? '';
  if (!Buffer.isBuffer(req.body) || !paymentProvider.verifyWebhook(req.body, signature)) {
    await audit(null, 'WEBHOOK_SIGNATURE_INVALID', 'payment', null, {}, req.ip);
    return res.status(400).json({ error: { code: 'BAD_SIGNATURE', message: 'Invalid signature' } });
  }
  const event = JSON.parse(req.body.toString('utf8'));
  try {
    if (event.event === 'payment.captured') {
      const p = event.payload.payment.entity;
      await capturePayment(p.order_id, p.id, p.method);
    } else if (event.event === 'payment.failed') {
      const p = event.payload.payment.entity;
      const payment = await prisma.payment.findUnique({ where: { providerOrderId: p.order_id } });
      if (payment) await failPayment(payment.id, p.error_description ?? 'Payment failed');
    }
  } catch (e) {
    logger.warn({ e }, 'webhook processing issue');
  }
  res.json({ ok: true });
}));

router.use(requireAuth);

router.get('/config', (_req, res) => {
  res.json({ provider: paymentProvider.name, publicKey: paymentProvider.publicKey, methods: ['upi', 'card', 'netbanking'] });
});

const checkoutSchema = z.object({ addressId: z.uuid(), idempotencyKey: z.string().min(8).max(80) });

router.post('/checkout', requireRole('CUSTOMER'), requireVerifiedEmail, validate(checkoutSchema), ah(async (req, res) => {
  const userId = req.user!.id;
  const { addressId, idempotencyKey } = req.body as z.infer<typeof checkoutSchema>;

  // Duplicate submission protection: the same key returns the same payment.
  const existing = await prisma.payment.findUnique({ where: { idempotencyKey }, include: { orders: { select: { id: true, orderNumber: true } } } });
  if (existing) {
    if (existing.userId !== userId) throw forbidden();
    return res.json({ paymentId: existing.id, providerOrderId: existing.providerOrderId, amount: existing.amount, provider: existing.provider, publicKey: paymentProvider.publicKey, orders: existing.orders, status: existing.status });
  }

  const address = await prisma.address.findFirst({ where: { id: addressId, userId, deletedAt: null } });
  if (!address) throw badRequest('Please choose a delivery address.');

  const cart = await loadCart(userId);
  if (!cart.lines.length) throw badRequest('Your cart is empty.');
  const broken = cart.lines.find((l) => l.problem);
  if (broken) throw badRequest(`${broken.product.title}: ${broken.problem}`);

  // Group by seller and enforce capacity before taking money.
  const bySeller = new Map<string, typeof cart.lines>();
  for (const l of cart.lines) bySeller.set(l.product.seller.id, [...(bySeller.get(l.product.seller.id) ?? []), l]);
  for (const [sellerId, lines] of bySeller) {
    const load = await getSellerLoad(sellerId);
    if (!load.acceptingOrders) {
      throw Object.assign(conflict(`${lines[0].product.seller.businessName} is at full capacity and has paused new orders.`), {
        details: { sellerId, alternatives: await alternativeSellers(sellerId) },
      });
    }
  }

  const settings = await getSettings();
  const cartItems = await prisma.cartItem.findMany({ where: { userId }, include: { measurement: true, product: { include: { options: true } } } });
  const addressSnapshot = { fullName: address.fullName, phone: address.phone, line1: address.line1, line2: address.line2, city: address.city, state: address.state, postalCode: address.postalCode };

  const plans = [] as { sellerId: string; subtotal: number; total: number; commission: number; sellerEarning: number; eta: Date; lines: typeof cart.lines }[];
  for (const [sellerId, lines] of bySeller) {
    const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
    const total = subtotal + settings.shippingFeePaise;
    const { commission, sellerEarning } = splitCommission(total, settings.commissionRatePercent);
    const maxDays = Math.max(...lines.map((l) => l.product.productionDays));
    const eta = (await estimateDelivery(sellerId, maxDays)).estimatedDate;
    plans.push({ sellerId, subtotal, total, commission, sellerEarning, eta, lines });
  }
  const amount = plans.reduce((s, p) => s + p.total, 0);
  const gatewayOrder = await paymentProvider.createOrder(amount, idempotencyKey.slice(0, 40));

  const payment = await prisma.$transaction(async (tx) => {
    const pay = await tx.payment.create({
      data: { userId, provider: paymentProvider.name, providerOrderId: gatewayOrder.providerOrderId, idempotencyKey, amount },
    });
    for (const p of plans) {
      const order = await tx.order.create({
        data: {
          orderNumber: orderNumber(), customerId: userId, sellerId: p.sellerId, paymentId: pay.id,
          subtotal: p.subtotal, shippingFee: settings.shippingFeePaise, total: p.total,
          commissionRate: settings.commissionRatePercent, commissionAmount: p.commission, sellerEarning: p.sellerEarning,
          shippingAddress: addressSnapshot, estimatedDeliveryDate: p.eta,
        },
      });
      await tx.productionStage.create({ data: { orderId: order.id, status: 'PLACED', updatedById: userId } });
      for (const l of p.lines) {
        const ci = cartItems.find((c) => c.id === l.id)!;
        const m = ci.measurement;
        await tx.orderItem.create({
          data: {
            orderId: order.id, productId: l.product.id, title: l.product.title, imageUrl: l.product.image, size: l.size,
            quantity: l.quantity, unitPrice: l.unitPrice, lineTotal: l.lineTotal, notes: l.notes,
            measurementSnapshot: m ? { label: m.label, unit: m.unit, chest: m.chest?.toString(), waist: m.waist?.toString(), hips: m.hips?.toString(), shoulder: m.shoulder?.toString(), sleeveLength: m.sleeveLength?.toString(), inseam: m.inseam?.toString(), height: m.height?.toString(), notes: m.notes } : undefined,
            customizations: {
              create: ci.optionIds.map((id) => {
                const o = ci.product.options.find((x) => x.id === id)!;
                return { type: o.type, label: o.label, value: o.value, priceDelta: o.priceDelta };
              }),
            },
          },
        });
      }
    }
    return tx.payment.findUniqueOrThrow({ where: { id: pay.id }, include: { orders: { select: { id: true, orderNumber: true } } } });
  });

  await audit(userId, 'CHECKOUT_CREATED', 'payment', payment.id, { amount, orders: payment.orders.length }, req.ip);
  res.status(201).json({
    paymentId: payment.id, providerOrderId: payment.providerOrderId, amount, provider: paymentProvider.name,
    publicKey: paymentProvider.publicKey, orders: payment.orders, status: payment.status,
  });
}));

const verifySchema = z.object({ providerOrderId: z.string().min(5).max(100), providerPaymentId: z.string().min(5).max(100), signature: z.string().min(10).max(200), method: z.enum(['upi', 'card', 'netbanking']).optional() });

/** Server-side verification: the order is only confirmed if the gateway signature checks out. */
router.post('/verify', validate(verifySchema), ah(async (req, res) => {
  const d = req.body as z.infer<typeof verifySchema>;
  const payment = await prisma.payment.findUnique({ where: { providerOrderId: d.providerOrderId } });
  if (!payment || payment.userId !== req.user!.id) throw notFound('Payment');
  if (!paymentProvider.verifySignature(d.providerOrderId, d.providerPaymentId, d.signature)) {
    await audit(req.user!.id, 'PAYMENT_SIGNATURE_INVALID', 'payment', payment.id, {}, req.ip);
    throw badRequest('Payment could not be verified. If money was deducted it will be refunded automatically by the gateway.');
  }
  const { alreadyProcessed } = await capturePayment(d.providerOrderId, d.providerPaymentId, d.method);
  const orders = await prisma.order.findMany({ where: { paymentId: payment.id }, select: { id: true, orderNumber: true, status: true } });
  res.json({ ok: true, alreadyProcessed, orders });
}));

router.post('/:id/fail', validate(z.object({ reason: z.string().max(200).default('Payment was not completed') })), ah(async (req, res) => {
  const payment = await prisma.payment.findFirst({ where: { id: String(req.params.id), userId: req.user!.id } });
  if (!payment) throw notFound('Payment');
  await failPayment(payment.id, req.body.reason);
  res.json({ ok: true });
}));

/** DEVELOPMENT ONLY: simulated gateway (stands in for Razorpay Checkout). */
router.post('/mock/complete', validate(z.object({
  providerOrderId: z.string(), method: z.enum(['upi', 'card', 'netbanking']), outcome: z.enum(['success', 'failure']),
})), ah(async (req, res) => {
  if (paymentProvider.name !== 'mock') throw notFound('Endpoint');
  const payment = await prisma.payment.findUnique({ where: { providerOrderId: req.body.providerOrderId } });
  if (!payment || payment.userId !== req.user!.id) throw notFound('Payment');
  if (req.body.outcome === 'failure') {
    await failPayment(payment.id, `Simulated ${req.body.method} failure`);
    return res.json({ ok: false });
  }
  res.json({ ok: true, ...mockProvider.simulate(payment.providerOrderId) });
}));

router.get('/history', ah(async (req, res) => {
  const payments = await prisma.payment.findMany({
    where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' }, take: 50,
    select: { id: true, amount: true, status: true, method: true, provider: true, refundedAmount: true, createdAt: true, capturedAt: true, orders: { select: { id: true, orderNumber: true } } },
  });
  res.json({ payments });
}));
