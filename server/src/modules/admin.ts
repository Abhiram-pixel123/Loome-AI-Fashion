import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ah, paginate } from '../lib/http.js';
import { badRequest, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { DEFAULT_SETTINGS, getSettings } from '../lib/settings.js';
import { slugify } from '../lib/slug.js';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/auth.js';
import { notify } from '../services/notifications.js';
import { refundOrder, STATUS_LABEL } from '../services/orders.js';
import { ACTIVE_STATUSES } from '../services/capacity.js';
import { recomputeRatings } from './orders.js';

export const router = Router();
router.use(requireRole('ADMIN'));

const reason = z.object({ reason: z.string().trim().min(3).max(500) });

// ── Overview ──
router.get('/overview', ah(async (_req, res) => {
  const dayAgo = new Date(Date.now() - 86_400_000);
  const [users, customers, sellers, verified, pending, active, completed, cancelled, refunds, commission, gmv, failedLogins, rateLimited, openDisputes] = await Promise.all([
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.user.count({ where: { role: 'CUSTOMER', status: 'ACTIVE', deletedAt: null } }),
    prisma.sellerProfile.count({ where: { deletedAt: null } }),
    prisma.sellerProfile.count({ where: { isVerified: true, status: 'APPROVED' } }),
    prisma.sellerProfile.count({ where: { status: 'PENDING_REVIEW' } }),
    prisma.order.count({ where: { status: { in: ACTIVE_STATUSES } } }),
    prisma.order.count({ where: { status: 'DELIVERED' } }),
    prisma.order.count({ where: { status: { in: ['CANCELLED', 'REJECTED'] }, paymentId: { not: null }, payment: { status: { not: 'FAILED' } } } }),
    prisma.refund.aggregate({ where: { status: 'PROCESSED' }, _sum: { amount: true }, _count: true }),
    prisma.sellerSettlement.aggregate({ where: { status: { not: 'REVERSED' } }, _sum: { commissionAmount: true } }),
    prisma.payment.aggregate({ where: { status: { in: ['CAPTURED', 'PARTIALLY_REFUNDED'] } }, _sum: { amount: true } }),
    prisma.loginEvent.count({ where: { success: false, createdAt: { gte: dayAgo } } }),
    prisma.auditLog.count({ where: { action: 'RATE_LIMITED', createdAt: { gte: dayAgo } } }),
    prisma.dispute.count({ where: { status: { in: ['OPEN', 'SELLER_RESPONDED', 'UNDER_REVIEW'] } } }),
  ]);
  const recent = await prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 10, include: { actor: { select: { name: true, role: true } } } });
  // Suspicious: 5+ failed logins for the same email in 24h
  const suspicious = await prisma.loginEvent.groupBy({ by: ['email'], where: { success: false, createdAt: { gte: dayAgo } }, _count: true, having: { email: { _count: { gte: 5 } } } });
  res.json({
    stats: {
      users, customers, sellers, verifiedSellers: verified, pendingVerification: pending, activeOrders: active, completedOrders: completed,
      cancelledOrders: cancelled, refundsCount: refunds._count, refundsAmount: refunds._sum.amount ?? 0,
      commission: commission._sum.commissionAmount ?? 0, gmv: gmv._sum.amount ?? 0, openDisputes, failedLogins24h: failedLogins, rateLimited24h: rateLimited,
    },
    recent,
    suspicious: suspicious.map((s) => ({ email: s.email, failures: s._count })),
  });
}));

// ── Users ──
router.get('/users', ah(async (req, res) => {
  const { skip, take, page, pageSize } = paginate(req.query);
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const role = typeof req.query.role === 'string' && ['CUSTOMER', 'SELLER', 'ADMIN'].includes(req.query.role) ? req.query.role : undefined;
  const where: Prisma.UserWhereInput = {
    deletedAt: null,
    ...(role ? { role: role as never } : {}),
    ...(search ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }] } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.user.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, select: { id: true, name: true, email: true, role: true, status: true, emailVerifiedAt: true, lastLoginAt: true, createdAt: true } }),
    prisma.user.count({ where }),
  ]);
  res.json({ items, total, page, pageSize });
}));
router.get('/users/:id/activity', ah(async (req, res) => {
  const id = String(req.params.id);
  const [logins, actions, orders] = await Promise.all([
    prisma.loginEvent.findMany({ where: { userId: id }, orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.auditLog.findMany({ where: { OR: [{ actorId: id }, { entityId: id }] }, orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.order.count({ where: { customerId: id } }),
  ]);
  res.json({ logins, actions, orders });
}));
router.post('/users/:id/suspend', validate(reason), ah(async (req, res) => {
  const id = String(req.params.id);
  if (id === req.user!.id) throw badRequest('You cannot suspend yourself.');
  await prisma.user.update({ where: { id }, data: { status: 'SUSPENDED' } });
  await prisma.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
  await audit(req.user!.id, 'USER_SUSPENDED', 'user', id, { reason: req.body.reason }, req.ip);
  res.json({ ok: true });
}));
router.post('/users/:id/restore', ah(async (req, res) => {
  const id = String(req.params.id);
  await prisma.user.update({ where: { id }, data: { status: 'ACTIVE', failedLoginCount: 0, lockedUntil: null } });
  await audit(req.user!.id, 'USER_RESTORED', 'user', id, {}, req.ip);
  res.json({ ok: true });
}));

// ── Sellers & verification ──
router.get('/sellers', ah(async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const sellers = await prisma.sellerProfile.findMany({
    where: { deletedAt: null, ...(status ? { status: status as never } : {}) }, orderBy: { createdAt: 'desc' }, take: 200,
    select: { id: true, businessName: true, slug: true, sellerType: true, city: true, state: true, status: true, isVerified: true, ratingAvg: true, createdAt: true, user: { select: { email: true, name: true } }, _count: { select: { products: true, orders: true } } },
  });
  res.json({ sellers });
}));
router.get('/verification', ah(async (_req, res) => {
  const items = await prisma.sellerVerification.findMany({
    where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } }, orderBy: { submittedAt: 'asc' },
    include: { seller: { select: { id: true, businessName: true, city: true, state: true, sellerType: true, experienceYears: true } } },
  });
  res.json({ items });
}));
router.get('/verification/:id', ah(async (req, res) => {
  const v = await prisma.sellerVerification.findUnique({
    where: { id: String(req.params.id) },
    include: { seller: { include: { portfolio: true, user: { select: { name: true, email: true, phone: true, createdAt: true } } } }, kycFile: { select: { id: true, mimeType: true, originalName: true, sizeBytes: true } } },
  });
  if (!v) throw notFound('Application');
  if (v.status === 'SUBMITTED') await prisma.sellerVerification.update({ where: { id: v.id }, data: { status: 'UNDER_REVIEW', reviewerId: req.user!.id } });
  await audit(req.user!.id, 'KYC_VIEWED', 'seller_verification', v.id, {}, req.ip);
  res.json({ verification: v });
}));
router.post('/verification/:id/decision', validate(z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  kycOk: z.boolean(), portfolioOk: z.boolean(),
  notes: z.string().trim().max(1000).optional(),
})), ah(async (req, res) => {
  const v = await prisma.sellerVerification.findUnique({ where: { id: String(req.params.id) }, include: { seller: true } });
  if (!v || !['SUBMITTED', 'UNDER_REVIEW'].includes(v.status)) throw notFound('Pending application');
  const approve = req.body.decision === 'APPROVE';
  if (approve && (!req.body.kycOk || !req.body.portfolioOk)) throw badRequest('Confirm both KYC and portfolio checks before approving.');
  if (!approve && !req.body.notes) throw badRequest('Add a note explaining the rejection.');
  await prisma.$transaction([
    prisma.sellerVerification.update({ where: { id: v.id }, data: { status: approve ? 'APPROVED' : 'REJECTED', kycOk: req.body.kycOk, portfolioOk: req.body.portfolioOk, reviewNotes: req.body.notes, reviewerId: req.user!.id, reviewedAt: new Date() } }),
    prisma.sellerProfile.update({ where: { id: v.sellerId }, data: approve ? { status: 'APPROVED', isVerified: true, verifiedAt: new Date() } : { status: 'REJECTED' } }),
  ]);
  await audit(req.user!.id, approve ? 'SELLER_APPROVED' : 'SELLER_REJECTED', 'seller', v.sellerId, { notes: req.body.notes }, req.ip);
  await notify(v.seller.userId, 'VERIFICATION_UPDATE', approve ? 'You are verified on LOOME' : 'Verification needs changes', approve ? 'Your seller account is approved and your products are now visible.' : `Your application was not approved: ${req.body.notes}`, '/seller/profile', { email: true });
  res.json({ ok: true });
}));
router.post('/sellers/:id/suspend', validate(reason), ah(async (req, res) => {
  const s = await prisma.sellerProfile.update({ where: { id: String(req.params.id) }, data: { status: 'SUSPENDED' } });
  await audit(req.user!.id, 'SELLER_SUSPENDED', 'seller', s.id, { reason: req.body.reason }, req.ip);
  await notify(s.userId, 'ACCOUNT', 'Seller account suspended', `Reason: ${req.body.reason}`, '/seller', { email: true });
  res.json({ ok: true });
}));
router.post('/sellers/:id/restore', ah(async (req, res) => {
  const s = await prisma.sellerProfile.findUniqueOrThrow({ where: { id: String(req.params.id) } });
  await prisma.sellerProfile.update({ where: { id: s.id }, data: { status: s.isVerified ? 'APPROVED' : 'DRAFT' } });
  await audit(req.user!.id, 'SELLER_RESTORED', 'seller', s.id, {}, req.ip);
  res.json({ ok: true });
}));
router.post('/sellers/:id/badge', validate(z.object({ verified: z.boolean() })), ah(async (req, res) => {
  const s = await prisma.sellerProfile.findUniqueOrThrow({ where: { id: String(req.params.id) } });
  if (req.body.verified && s.status !== 'APPROVED') throw badRequest('Only approved sellers can hold the verified badge.');
  await prisma.sellerProfile.update({ where: { id: s.id }, data: { isVerified: req.body.verified, verifiedAt: req.body.verified ? new Date() : null } });
  await audit(req.user!.id, req.body.verified ? 'BADGE_ASSIGNED' : 'BADGE_REMOVED', 'seller', s.id, {}, req.ip);
  res.json({ ok: true });
}));

// ── Products & categories ──
router.get('/products', ah(async (req, res) => {
  const search = typeof req.query.q === 'string' ? req.query.q : '';
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const products = await prisma.product.findMany({
    where: { ...(status ? { status: status as never } : { deletedAt: null }), ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}) },
    orderBy: { createdAt: 'desc' }, take: 200,
    select: { id: true, title: true, slug: true, status: true, basePrice: true, isFeatured: true, moderationNote: true, createdAt: true, seller: { select: { businessName: true } }, category: { select: { name: true } }, images: { take: 1, select: { url: true } } },
  });
  res.json({ products });
}));
router.post('/products/:id/remove', validate(reason), ah(async (req, res) => {
  const p = await prisma.product.update({ where: { id: String(req.params.id) }, data: { status: 'REMOVED', moderationNote: req.body.reason }, include: { seller: true } });
  await audit(req.user!.id, 'PRODUCT_REMOVED', 'product', p.id, { reason: req.body.reason }, req.ip);
  await notify(p.seller.userId, 'MODERATION', 'Listing removed', `"${p.title}" was removed: ${req.body.reason}`, '/seller/products');
  res.json({ ok: true });
}));
router.post('/products/:id/restore', ah(async (req, res) => {
  await prisma.product.update({ where: { id: String(req.params.id) }, data: { status: 'ACTIVE', moderationNote: null } });
  await audit(req.user!.id, 'PRODUCT_RESTORED', 'product', String(req.params.id), {}, req.ip);
  res.json({ ok: true });
}));
router.post('/products/:id/feature', validate(z.object({ featured: z.boolean() })), ah(async (req, res) => {
  await prisma.product.update({ where: { id: String(req.params.id) }, data: { isFeatured: req.body.featured } });
  res.json({ ok: true });
}));
router.get('/categories', ah(async (_req, res) => {
  res.json({ categories: await prisma.category.findMany({ orderBy: { sortOrder: 'asc' }, include: { _count: { select: { products: true } } } }) });
}));
router.post('/categories', validate(z.object({ name: z.string().trim().min(2).max(40), description: z.string().max(200).optional() })), ah(async (req, res) => {
  const count = await prisma.category.count();
  const category = await prisma.category.create({ data: { ...req.body, slug: slugify(req.body.name), sortOrder: count } });
  await audit(req.user!.id, 'CATEGORY_CREATED', 'category', category.id, {}, req.ip);
  res.status(201).json({ category });
}));
router.patch('/categories/:id', validate(z.object({ name: z.string().trim().min(2).max(40).optional(), description: z.string().max(200).optional(), isActive: z.boolean().optional() })), ah(async (req, res) => {
  const category = await prisma.category.update({ where: { id: String(req.params.id) }, data: req.body });
  res.json({ category });
}));

// ── Orders ──
router.get('/orders', ah(async (req, res) => {
  const { skip, take, page, pageSize } = paginate(req.query);
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const where: Prisma.OrderWhereInput = {
    ...(status === 'active' ? { status: { in: ACTIVE_STATUSES } } : status ? { status: status as never } : {}),
    ...(search ? { orderNumber: { contains: search, mode: 'insensitive' } } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.order.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, select: { id: true, orderNumber: true, status: true, total: true, commissionAmount: true, createdAt: true, customer: { select: { name: true } }, seller: { select: { businessName: true } }, payment: { select: { status: true } } } }),
    prisma.order.count({ where }),
  ]);
  res.json({ items: items.map((o) => ({ ...o, statusLabel: STATUS_LABEL[o.status] })), total, page, pageSize });
}));

// ── Disputes ──
router.get('/disputes', ah(async (req, res) => {
  const open = req.query.status !== 'closed';
  const disputes = await prisma.dispute.findMany({
    where: { status: open ? { in: ['OPEN', 'SELLER_RESPONDED', 'UNDER_REVIEW'] } : { in: ['RESOLVED', 'REJECTED'] } },
    orderBy: { createdAt: 'asc' }, take: 100,
    include: { order: { select: { id: true, orderNumber: true, total: true, status: true } }, customer: { select: { name: true } }, seller: { select: { businessName: true } }, evidence: true },
  });
  res.json({ disputes });
}));
router.post('/disputes/:id/resolve', validate(z.object({
  outcome: z.enum(['RESOLVED', 'REJECTED']),
  resolution: z.enum(['REFUND', 'REPLACEMENT', 'ALTERATION', 'REPRODUCTION', 'NO_ACTION']),
  refundAmount: z.coerce.number().min(1).optional(),
  note: z.string().trim().min(3).max(1000),
})), ah(async (req, res) => {
  const d = await prisma.dispute.findUnique({ where: { id: String(req.params.id) }, include: { order: true, seller: true } });
  if (!d || ['RESOLVED', 'REJECTED'].includes(d.status)) throw notFound('Open dispute');
  if (req.body.resolution === 'REFUND' && req.body.outcome === 'RESOLVED') {
    await refundOrder(d.orderId, `Dispute resolution: ${req.body.note}`, req.user!.id, req.body.refundAmount ? Math.round(req.body.refundAmount * 100) : undefined);
  }
  await prisma.dispute.update({ where: { id: d.id }, data: { status: req.body.outcome, resolution: req.body.resolution, resolutionNote: req.body.note, resolvedById: req.user!.id, resolvedAt: new Date() } });
  await prisma.sellerSettlement.updateMany({ where: { orderId: d.orderId, status: 'ON_HOLD' }, data: { status: 'PENDING' } });
  await audit(req.user!.id, 'DISPUTE_RESOLVED', 'dispute', d.id, { outcome: req.body.outcome, resolution: req.body.resolution }, req.ip);
  await notify(d.customerId, 'DISPUTE_UPDATE', 'Your request was reviewed', `Decision: ${req.body.resolution.replace('_', ' ').toLowerCase()}. ${req.body.note}`, `/orders/${d.orderId}`, { email: true });
  await notify(d.seller.userId, 'DISPUTE_UPDATE', 'Dispute decision', `Decision on ${d.order.orderNumber}: ${req.body.resolution.replace('_', ' ').toLowerCase()}.`, `/seller/orders/${d.orderId}`);
  res.json({ ok: true });
}));

// ── Payments, refunds, settlements ──
router.get('/payments', ah(async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const payments = await prisma.payment.findMany({
    where: status ? { status: status as never } : {}, orderBy: { createdAt: 'desc' }, take: 200,
    select: { id: true, provider: true, providerOrderId: true, providerPaymentId: true, amount: true, refundedAmount: true, status: true, method: true, failureReason: true, createdAt: true, user: { select: { name: true, email: true } }, orders: { select: { id: true, orderNumber: true } } },
  });
  res.json({ payments });
}));
router.get('/refunds', ah(async (_req, res) => {
  res.json({ refunds: await prisma.refund.findMany({ orderBy: { createdAt: 'desc' }, take: 200, include: { order: { select: { id: true, orderNumber: true } } } }) });
}));
router.post('/orders/:id/refund', validate(z.object({ amount: z.coerce.number().min(1).optional(), reason: z.string().trim().min(3).max(300) })), ah(async (req, res) => {
  const refund = await refundOrder(String(req.params.id), req.body.reason, req.user!.id, req.body.amount ? Math.round(req.body.amount * 100) : undefined);
  res.json({ refund });
}));
router.get('/settlements', ah(async (req, res) => {
  await prisma.sellerSettlement.updateMany({ where: { status: 'PENDING', eligibleAt: { lte: new Date() } }, data: { status: 'ELIGIBLE' } });
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  res.json({
    settlements: await prisma.sellerSettlement.findMany({
      where: status ? { status: status as never } : {}, orderBy: { createdAt: 'desc' }, take: 200,
      include: { seller: { select: { businessName: true } }, order: { select: { orderNumber: true, status: true } } },
    }),
  });
}));
router.post('/settlements/:id/mark-paid', validate(z.object({ reference: z.string().trim().min(3).max(80) })), ah(async (req, res) => {
  const s = await prisma.sellerSettlement.findUnique({ where: { id: String(req.params.id) }, include: { seller: true } });
  if (!s || s.status !== 'ELIGIBLE') throw badRequest('Only eligible settlements can be marked as paid.');
  await prisma.sellerSettlement.update({ where: { id: s.id }, data: { status: 'PAID', paidAt: new Date(), reference: req.body.reference } });
  await audit(req.user!.id, 'SETTLEMENT_PAID', 'settlement', s.id, { reference: req.body.reference }, req.ip);
  await notify(s.seller.userId, 'SETTLEMENT', 'Payout recorded', `₹${(s.netAmount / 100).toFixed(2)} payout recorded (ref ${req.body.reference}).`, '/seller/earnings');
  res.json({ ok: true });
}));

// ── Reviews ──
router.get('/reviews', ah(async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : 'PUBLISHED';
  res.json({
    reviews: await prisma.review.findMany({
      where: { status: status as never }, orderBy: [{ rating: 'asc' }, { createdAt: 'desc' }], take: 200,
      include: { customer: { select: { name: true, email: true } }, product: { select: { title: true } }, seller: { select: { businessName: true } } },
    }),
  });
}));
router.post('/reviews/:id/moderate', validate(z.object({ status: z.enum(['PUBLISHED', 'HIDDEN', 'REMOVED']), reason: z.string().trim().max(300).optional() })), ah(async (req, res) => {
  const r = await prisma.review.update({ where: { id: String(req.params.id) }, data: { status: req.body.status, moderationReason: req.body.reason, moderatedById: req.user!.id } });
  await recomputeRatings(r.productId, r.sellerId);
  await audit(req.user!.id, `REVIEW_${req.body.status}`, 'review', r.id, { reason: req.body.reason }, req.ip);
  res.json({ ok: true });
}));

// ── Security & audit ──
router.get('/audit-logs', ah(async (req, res) => {
  const { skip, take, page, pageSize } = paginate(req.query, 100);
  const action = typeof req.query.action === 'string' ? req.query.action : undefined;
  const where: Prisma.AuditLogWhereInput = action ? { action } : {};
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, include: { actor: { select: { name: true, email: true, role: true } } } }),
    prisma.auditLog.count({ where }),
  ]);
  res.json({ items, total, page, pageSize });
}));
router.get('/security', ah(async (_req, res) => {
  const dayAgo = new Date(Date.now() - 86_400_000);
  const [failed, rateLimited, signature, locked] = await Promise.all([
    prisma.loginEvent.findMany({ where: { success: false }, orderBy: { createdAt: 'desc' }, take: 50 }),
    prisma.auditLog.findMany({ where: { action: 'RATE_LIMITED', createdAt: { gte: dayAgo } }, orderBy: { createdAt: 'desc' }, take: 50 }),
    prisma.auditLog.findMany({ where: { action: { in: ['PAYMENT_SIGNATURE_INVALID', 'WEBHOOK_SIGNATURE_INVALID'] } }, orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.user.findMany({ where: { lockedUntil: { gt: new Date() } }, select: { id: true, email: true, lockedUntil: true } }),
  ]);
  res.json({ failedLogins: failed, rateLimited, paymentSignatureFailures: signature, lockedAccounts: locked });
}));

// ── Analytics ──
router.get('/analytics', ah(async (_req, res) => {
  const since = new Date(); since.setMonth(since.getMonth() - 5); since.setDate(1); since.setHours(0, 0, 0, 0);
  const [users, sellers, orders, byCategory, byStatus, disputes] = await Promise.all([
    prisma.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true, role: true } }),
    prisma.sellerProfile.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.order.findMany({ where: { createdAt: { gte: since }, status: { notIn: ['PLACED'] } }, select: { createdAt: true, total: true, commissionAmount: true, status: true } }),
    prisma.orderItem.findMany({ where: { order: { status: { notIn: ['PLACED', 'CANCELLED'] } } }, select: { lineTotal: true, product: { select: { category: { select: { name: true } } } } } }),
    prisma.order.groupBy({ by: ['status'], _count: true, where: { status: { not: 'PLACED' } } }),
    prisma.dispute.groupBy({ by: ['type'], _count: true }),
  ]);
  const months = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(since); d.setMonth(since.getMonth() + i);
    const same = (x: Date) => x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear();
    const mo = orders.filter((o) => same(o.createdAt) && !['CANCELLED', 'REJECTED'].includes(o.status));
    months.push({
      month: d.toLocaleString('en-IN', { month: 'short', year: '2-digit' }),
      customers: users.filter((u) => u.role === 'CUSTOMER' && same(u.createdAt)).length,
      sellers: sellers.filter((s) => same(s.createdAt)).length,
      orders: mo.length,
      gmv: mo.reduce((s, o) => s + o.total, 0),
      commission: mo.reduce((s, o) => s + o.commissionAmount, 0),
    });
  }
  const cat = new Map<string, number>();
  for (const it of byCategory) cat.set(it.product.category.name, (cat.get(it.product.category.name) ?? 0) + it.lineTotal);
  res.json({
    months,
    categories: [...cat.entries()].map(([name, revenue]) => ({ name, revenue })).sort((a, b) => b.revenue - a.revenue),
    byStatus: byStatus.map((b) => ({ status: b.status, label: STATUS_LABEL[b.status], count: b._count })),
    disputes: disputes.map((d) => ({ type: d.type, count: d._count })),
  });
}));

// ── Settings (commission etc. are configurable, never hard-coded) ──
router.get('/settings', ah(async (_req, res) => res.json({ settings: await getSettings(), defaults: DEFAULT_SETTINGS })));
router.put('/settings', validate(z.object({
  commissionRatePercent: z.coerce.number().min(0).max(50),
  shippingFeePaise: z.coerce.number().int().min(0).max(100000),
  shippingDays: z.coerce.number().int().min(1).max(30),
  returnWindowDays: z.coerce.number().int().min(0).max(60),
  customAlterationWindowDays: z.coerce.number().int().min(0).max(60),
  capacityWarnThreshold: z.coerce.number().min(0.1).max(1),
}).partial()), ah(async (req, res) => {
  for (const [key, value] of Object.entries(req.body)) {
    await prisma.platformSetting.upsert({ where: { key }, update: { value: value as number, updatedById: req.user!.id }, create: { key, value: value as number, updatedById: req.user!.id } });
  }
  await audit(req.user!.id, 'SETTINGS_UPDATED', 'settings', null, req.body, req.ip);
  res.json({ settings: await getSettings() });
}));
