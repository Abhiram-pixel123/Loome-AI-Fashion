import { Router, type Request } from 'express';
import { z } from 'zod';
import type { OrderStatus, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ah, paginate } from '../lib/http.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { notify } from '../services/notifications.js';
import { CUSTOMER_CANCELLABLE, SELLER_TRANSITIONS, STATUS_LABEL, addStage, refundOrder, settlementEligibleAt } from '../services/orders.js';

export const router = Router();
router.use(requireAuth);

const orderInclude = {
  items: { include: { customizations: true } },
  stages: { orderBy: { createdAt: 'asc' } },
  payment: { select: { id: true, status: true, method: true, amount: true, refundedAmount: true, capturedAt: true } },
  refunds: { select: { id: true, amount: true, status: true, reason: true, createdAt: true } },
  seller: { select: { id: true, businessName: true, slug: true, city: true, isVerified: true, userId: true } },
  customer: { select: { id: true, name: true } },
  reviews: { select: { id: true, productId: true, rating: true } },
  disputes: { orderBy: { createdAt: 'desc' }, include: { evidence: true } },
} satisfies Prisma.OrderInclude;

/** Authorization: customer who placed it, the fulfilling seller, or an admin. */
async function loadOrderFor(req: Request, id: string) {
  const order = await prisma.order.findUnique({ where: { id }, include: orderInclude });
  if (!order) throw notFound('Order');
  const u = req.user!;
  const allowed = u.role === 'ADMIN' || order.customerId === u.id || (u.role === 'SELLER' && order.sellerId === u.sellerId);
  if (!allowed) throw notFound('Order'); // do not reveal existence
  return order;
}

function serialize(order: Awaited<ReturnType<typeof loadOrderFor>>, viewerRole: string) {
  const { seller, ...rest } = order;
  return {
    ...rest,
    seller: { id: seller.id, businessName: seller.businessName, slug: seller.slug, city: seller.city, isVerified: seller.isVerified },
    statusLabel: STATUS_LABEL[order.status],
    allowedTransitions: viewerRole === 'SELLER' ? SELLER_TRANSITIONS[order.status] ?? [] : [],
    // commission details are for seller/admin
    ...(viewerRole === 'CUSTOMER' ? { commissionAmount: undefined, sellerEarning: undefined, commissionRate: undefined } : {}),
  };
}

router.get('/', requireRole('CUSTOMER'), ah(async (req, res) => {
  const { skip, take } = paginate(req.query);
  const orders = await prisma.order.findMany({
    where: { customerId: req.user!.id, NOT: { status: 'PLACED', payment: { status: 'CREATED' }, createdAt: { lt: new Date(Date.now() - 86_400_000) } } },
    orderBy: { createdAt: 'desc' }, skip, take,
    select: {
      id: true, orderNumber: true, status: true, total: true, createdAt: true, estimatedDeliveryDate: true,
      seller: { select: { businessName: true, slug: true } },
      items: { select: { title: true, imageUrl: true, quantity: true }, take: 3 },
    },
  });
  res.json({ orders: orders.map((o) => ({ ...o, statusLabel: STATUS_LABEL[o.status] })) });
}));

router.get('/:id', ah(async (req, res) => {
  const order = await loadOrderFor(req, String(req.params.id));
  res.json({ order: serialize(order, req.user!.role) });
}));

router.post('/:id/cancel', requireRole('CUSTOMER', 'ADMIN'), validate(z.object({ reason: z.string().trim().min(3).max(300) })), ah(async (req, res) => {
  const order = await loadOrderFor(req, String(req.params.id));
  if (req.user!.role === 'CUSTOMER' && !CUSTOMER_CANCELLABLE.includes(order.status)) {
    throw badRequest('This order is already in production and can no longer be cancelled. You can message the designer or raise a request after delivery.');
  }
  if (['DELIVERED', 'CANCELLED', 'REJECTED'].includes(order.status)) throw badRequest('This order cannot be cancelled.');
  const wasPaid = order.payment?.status === 'CAPTURED' || order.payment?.status === 'PARTIALLY_REFUNDED';
  await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: order.id }, data: { status: 'CANCELLED', cancelReason: req.body.reason } });
    await addStage(tx, order.id, 'CANCELLED', req.user!.id, req.body.reason);
  });
  if (wasPaid) await refundOrder(order.id, `Cancelled: ${req.body.reason}`, req.user!.id);
  await notify(order.seller.userId, 'ORDER_CANCELLED', 'Order cancelled', `Order ${order.orderNumber} was cancelled.`, `/seller/orders/${order.id}`);
  await audit(req.user!.id, 'ORDER_CANCELLED', 'order', order.id, { reason: req.body.reason }, req.ip);
  res.json({ ok: true });
}));

const statusSchema = z.object({
  status: z.enum(['SELLER_ACCEPTED', 'REJECTED', 'MATERIAL_PREPARATION', 'CUTTING', 'STITCHING', 'EMBROIDERY', 'QUALITY_CHECK', 'PACKAGING', 'SHIPPED', 'DELIVERED']),
  note: z.string().trim().max(300).optional(),
  trackingCarrier: z.string().trim().max(60).optional(),
  trackingNumber: z.string().trim().max(60).optional(),
});

router.post('/:id/status', requireRole('SELLER'), validate(statusSchema), ah(async (req, res) => {
  const d = req.body as z.infer<typeof statusSchema>;
  const order = await loadOrderFor(req, String(req.params.id));
  const allowed = SELLER_TRANSITIONS[order.status] ?? [];
  if (!allowed.includes(d.status as OrderStatus)) {
    throw badRequest(`Cannot move from "${STATUS_LABEL[order.status]}" to "${STATUS_LABEL[d.status as OrderStatus]}".`);
  }
  if (d.status === 'SHIPPED' && (!d.trackingCarrier || !d.trackingNumber)) throw badRequest('Add the courier and tracking number to mark as shipped.');
  if (d.status === 'REJECTED' && !d.note) throw badRequest('Please tell the customer why you are declining.');

  const deliveredAt = d.status === 'DELIVERED' ? new Date() : undefined;
  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: d.status,
        ...(d.status === 'SHIPPED' ? { trackingCarrier: d.trackingCarrier, trackingNumber: d.trackingNumber } : {}),
        ...(d.status === 'REJECTED' ? { cancelReason: d.note } : {}),
        ...(deliveredAt ? { deliveredAt } : {}),
      },
    });
    await addStage(tx, order.id, d.status, req.user!.id, d.note);
  });
  if (deliveredAt) {
    await prisma.sellerSettlement.updateMany({ where: { orderId: order.id, status: 'PENDING' }, data: { eligibleAt: await settlementEligibleAt(order.id, deliveredAt) } });
  }
  if (d.status === 'REJECTED') await refundOrder(order.id, `Declined by designer: ${d.note}`, req.user!.id);
  await notify(order.customerId, 'PRODUCTION_UPDATE', STATUS_LABEL[d.status as OrderStatus], `Order ${order.orderNumber}: ${STATUS_LABEL[d.status as OrderStatus]}${d.note ? ` — ${d.note}` : ''}`, `/orders/${order.id}`, { email: ['SHIPPED', 'DELIVERED', 'REJECTED', 'SELLER_ACCEPTED'].includes(d.status) });
  res.json({ ok: true });
}));

router.post('/:id/confirm-delivery', requireRole('CUSTOMER'), ah(async (req, res) => {
  const order = await loadOrderFor(req, String(req.params.id));
  if (order.status !== 'SHIPPED') throw badRequest('Only shipped orders can be confirmed as delivered.');
  const deliveredAt = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: order.id }, data: { status: 'DELIVERED', deliveredAt } });
    await addStage(tx, order.id, 'DELIVERED', req.user!.id, 'Confirmed by customer');
  });
  await prisma.sellerSettlement.updateMany({ where: { orderId: order.id, status: 'PENDING' }, data: { eligibleAt: await settlementEligibleAt(order.id, deliveredAt) } });
  await notify(order.seller.userId, 'ORDER_DELIVERED', 'Order delivered', `Customer confirmed delivery of ${order.orderNumber}.`, `/seller/orders/${order.id}`);
  res.json({ ok: true });
}));

// ── Reviews: only after a delivered purchase, one per product per order ──
const reviewSchema = z.object({
  productId: z.uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  text: z.string().trim().max(1500).optional(),
  images: z.array(z.string().startsWith('/files/')).max(4).default([]),
});
router.post('/:id/reviews', requireRole('CUSTOMER'), validate(reviewSchema), ah(async (req, res) => {
  const d = req.body as z.infer<typeof reviewSchema>;
  const order = await loadOrderFor(req, String(req.params.id));
  if (order.customerId !== req.user!.id) throw forbidden();
  if (order.status !== 'DELIVERED') throw badRequest('You can review an item once your order is delivered.');
  if (!order.items.some((i) => i.productId === d.productId)) throw badRequest('That product is not part of this order.');
  const review = await prisma.review.create({ data: { ...d, orderId: order.id, sellerId: order.sellerId, customerId: req.user!.id } });
  await recomputeRatings(d.productId, order.sellerId);
  await notify(order.seller.userId, 'NEW_REVIEW', 'New review', `You received a ${d.rating}★ review.`, '/seller/reviews');
  res.status(201).json({ review });
}));

export async function recomputeRatings(productId: string, sellerId: string) {
  const [p, s] = await Promise.all([
    prisma.review.aggregate({ where: { productId, status: 'PUBLISHED' }, _avg: { rating: true }, _count: true }),
    prisma.review.aggregate({ where: { sellerId, status: 'PUBLISHED' }, _avg: { rating: true }, _count: true }),
  ]);
  await prisma.product.update({ where: { id: productId }, data: { ratingAvg: p._avg.rating ?? 0, ratingCount: p._count } });
  await prisma.sellerProfile.update({ where: { id: sellerId }, data: { ratingAvg: s._avg.rating ?? 0, ratingCount: s._count } });
}

// ── Disputes: customer issue → seller response → admin decision ──
const disputeSchema = z.object({
  type: z.enum(['RETURN', 'REFUND', 'ALTERATION', 'REPRODUCTION', 'OTHER']),
  reason: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(2000),
});
router.post('/:id/disputes', requireRole('CUSTOMER'), validate(disputeSchema), ah(async (req, res) => {
  const d = req.body as z.infer<typeof disputeSchema>;
  const order = await loadOrderFor(req, String(req.params.id));
  if (!['SHIPPED', 'DELIVERED'].includes(order.status)) throw badRequest('Requests can be raised once the order has shipped.');
  if (order.disputes.some((x) => ['OPEN', 'SELLER_RESPONDED', 'UNDER_REVIEW'].includes(x.status))) throw badRequest('There is already an open request for this order.');
  const isCustom = await prisma.orderItem.count({ where: { orderId: order.id, product: { returnPolicy: 'ALTERATION_ONLY' } } });
  if (isCustom && d.type === 'RETURN') throw badRequest('Custom-made items cannot be returned, but you can request an alteration, reproduction or refund review.');
  const dispute = await prisma.dispute.create({ data: { ...d, orderId: order.id, customerId: req.user!.id, sellerId: order.sellerId } });
  await prisma.sellerSettlement.updateMany({ where: { orderId: order.id, status: { in: ['PENDING', 'ELIGIBLE'] } }, data: { status: 'ON_HOLD' } });
  await notify(order.seller.userId, 'DISPUTE_OPENED', 'Customer request opened', `A ${d.type.toLowerCase()} request was raised on ${order.orderNumber}.`, `/seller/orders/${order.id}`);
  res.status(201).json({ dispute });
}));

router.post('/:id/disputes/:disputeId/respond', requireRole('SELLER'), validate(z.object({ response: z.string().trim().min(5).max(2000) })), ah(async (req, res) => {
  const order = await loadOrderFor(req, String(req.params.id));
  const dispute = order.disputes.find((x) => x.id === req.params.disputeId);
  if (!dispute || dispute.status !== 'OPEN') throw badRequest('This request is not awaiting your response.');
  await prisma.dispute.update({ where: { id: dispute.id }, data: { sellerResponse: req.body.response, status: 'SELLER_RESPONDED' } });
  await notify(order.customerId, 'DISPUTE_UPDATE', 'Designer responded', `The designer responded to your request on ${order.orderNumber}.`, `/orders/${order.id}`);
  res.json({ ok: true });
}));

router.post('/:id/disputes/:disputeId/evidence', validate(z.object({ note: z.string().trim().min(3).max(1000), fileUrl: z.string().startsWith('/files/').optional() })), ah(async (req, res) => {
  const order = await loadOrderFor(req, String(req.params.id));
  const dispute = order.disputes.find((x) => x.id === req.params.disputeId);
  if (!dispute || ['RESOLVED', 'REJECTED'].includes(dispute.status)) throw badRequest('Evidence can only be added to open requests.');
  await prisma.disputeEvidence.create({ data: { disputeId: dispute.id, uploaderId: req.user!.id, note: req.body.note, fileUrl: req.body.fileUrl } });
  res.status(201).json({ ok: true });
}));
