import { Router, type Request } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ah } from '../lib/http.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { uniqueSlug } from '../lib/slug.js';
import { audit } from '../lib/audit.js';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/auth.js';
import { getSellerLoad, ACTIVE_STATUSES } from '../services/capacity.js';
import { getSettings } from '../lib/settings.js';
import { STATUS_LABEL } from '../services/orders.js';
import { notify } from '../services/notifications.js';

export const router = Router();
router.use(requireRole('SELLER'));

const sid = (req: Request) => {
  if (!req.user!.sellerId) throw forbidden('Seller profile missing.');
  return req.user!.sellerId;
};

router.get('/me', ah(async (req, res) => {
  const sellerId = sid(req);
  const [seller, verification, load] = await Promise.all([
    prisma.sellerProfile.findUniqueOrThrow({ where: { id: sellerId }, include: { capacity: true, portfolio: { orderBy: { sortOrder: 'asc' } } } }),
    prisma.sellerVerification.findFirst({
      where: { sellerId }, orderBy: { submittedAt: 'desc' },
      select: { id: true, status: true, kycDocType: true, kycDocLast4: true, bankAccountLast4: true, bankIfsc: true, reviewNotes: true, submittedAt: true, reviewedAt: true },
    }),
    getSellerLoad(sellerId),
  ]);
  res.json({ seller, verification, load });
}));

const profileSchema = z.object({
  businessName: z.string().trim().min(2).max(100),
  sellerType: z.enum(['DESIGNER', 'TAILOR', 'BOUTIQUE', 'CREATOR']),
  tagline: z.string().trim().max(120).optional(),
  bio: z.string().trim().max(2000).optional(),
  specializations: z.array(z.string().trim().toLowerCase().max(30)).max(10).default([]),
  services: z.array(z.string().trim().max(60)).max(15).default([]),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  experienceYears: z.coerce.number().int().min(0).max(70),
  startingPrice: z.coerce.number().min(0).max(1_000_000).transform((r) => Math.round(r * 100)),
  pricingInfo: z.string().trim().max(500).optional(),
  contactEmail: z.email().optional(),
  contactPhone: z.string().trim().regex(/^\+?[0-9]{10,13}$/).optional(),
  avatarUrl: z.string().startsWith('/files/').optional(),
  coverUrl: z.string().startsWith('/files/').optional(),
});
router.put('/profile', validate(profileSchema), ah(async (req, res) => {
  const seller = await prisma.sellerProfile.update({ where: { id: sid(req) }, data: req.body });
  res.json({ seller });
}));

router.post('/portfolio', validate(z.object({ title: z.string().trim().min(2).max(80), description: z.string().max(300).optional(), imageUrl: z.string().min(1).max(500) })), ah(async (req, res) => {
  const count = await prisma.portfolioItem.count({ where: { sellerId: sid(req) } });
  if (count >= 30) throw badRequest('Portfolio limit reached (30 items).');
  res.status(201).json({ item: await prisma.portfolioItem.create({ data: { ...req.body, sellerId: sid(req), sortOrder: count } }) });
}));
router.delete('/portfolio/:id', ah(async (req, res) => {
  await prisma.portfolioItem.deleteMany({ where: { id: String(req.params.id), sellerId: sid(req) } });
  res.json({ ok: true });
}));

// ── Verification: KYC submission ──
const kycSchema = z.object({
  kycDocType: z.enum(['AADHAAR', 'PAN', 'GSTIN', 'OTHER']),
  kycDocNumber: z.string().trim().min(6).max(20).regex(/^[A-Za-z0-9]+$/, 'Letters and numbers only'),
  kycFileId: z.uuid(),
  bankAccountName: z.string().trim().min(2).max(80),
  bankAccountNumber: z.string().trim().regex(/^[0-9]{9,18}$/, 'Enter a valid account number'),
  bankIfsc: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Enter a valid IFSC code'),
});
router.post('/verification', validate(kycSchema), ah(async (req, res) => {
  const sellerId = sid(req);
  const d = req.body as z.infer<typeof kycSchema>;
  const seller = await prisma.sellerProfile.findUniqueOrThrow({ where: { id: sellerId }, include: { _count: { select: { portfolio: true } } } });
  if (['PENDING_REVIEW', 'APPROVED'].includes(seller.status)) throw badRequest('Your verification is already submitted or approved.');
  if (seller.status === 'SUSPENDED') throw forbidden('Your account is suspended.');
  if (!seller.bio || seller.specializations.length === 0) throw badRequest('Complete your business profile (bio and specializations) before submitting.');
  if (seller._count.portfolio < 1) throw badRequest('Add at least one portfolio item before submitting.');
  const file = await prisma.fileObject.findFirst({ where: { id: d.kycFileId, ownerId: req.user!.id, purpose: 'KYC' } });
  if (!file) throw badRequest('Upload your KYC document first.');
  // Only masked values are persisted.
  await prisma.$transaction([
    prisma.sellerVerification.create({
      data: {
        sellerId, kycDocType: d.kycDocType, kycDocLast4: d.kycDocNumber.slice(-4), kycFileId: file.id,
        bankAccountName: d.bankAccountName, bankAccountLast4: d.bankAccountNumber.slice(-4), bankIfsc: d.bankIfsc,
      },
    }),
    prisma.sellerProfile.update({ where: { id: sellerId }, data: { status: 'PENDING_REVIEW' } }),
  ]);
  await audit(req.user!.id, 'KYC_SUBMITTED', 'seller', sellerId, {}, req.ip);
  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' }, select: { id: true } });
  for (const a of admins) await notify(a.id, 'VERIFICATION_PENDING', 'New seller application', `${seller.businessName} submitted verification.`, '/admin/verification');
  res.status(201).json({ ok: true });
}));

// ── Capacity ──
router.put('/capacity', validate(z.object({
  maxActiveOrders: z.coerce.number().int().min(1).max(1000),
  dailyCapacity: z.coerce.number().int().min(1).max(200),
  avgProductionDays: z.coerce.number().int().min(1).max(120),
  autoPause: z.boolean(),
  manuallyPaused: z.boolean(),
})), ah(async (req, res) => {
  const sellerId = sid(req);
  await prisma.sellerCapacity.upsert({ where: { sellerId }, update: req.body, create: { ...req.body, sellerId } });
  res.json({ load: await getSellerLoad(sellerId) });
}));

// ── Products ──
const optionSchema = z.object({
  type: z.enum(['FABRIC', 'COLOR', 'STYLE', 'NECKLINE', 'SLEEVE', 'LENGTH', 'FIT', 'PATTERN', 'EMBROIDERY']),
  label: z.string().trim().min(1).max(40),
  value: z.string().trim().min(1).max(40),
  priceDelta: z.coerce.number().min(-100000).max(100000).transform((r) => Math.round(r * 100)).default(0),
});
const productSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(20, 'Write at least 20 characters').max(5000),
  categoryId: z.uuid(),
  basePrice: z.coerce.number().min(1).max(1_000_000).transform((r) => Math.round(r * 100)),
  sizes: z.array(z.string().trim().max(10)).max(12).default([]),
  tags: z.array(z.string().trim().toLowerCase().max(30)).max(15).default([]),
  garmentType: z.enum(['kurti', 'saree', 'dress', 'shirt', 'trouser', 'lehenga', 'jacket', 'accessory']).default('kurti'),
  isCustomizable: z.boolean().default(false),
  madeToOrder: z.boolean().default(false),
  productionDays: z.coerce.number().int().min(1).max(120),
  returnPolicy: z.enum(['STANDARD_RETURN', 'ALTERATION_ONLY', 'NO_RETURN']).default('STANDARD_RETURN'),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).default('DRAFT'),
  images: z.array(z.object({ url: z.string().min(1).max(500), alt: z.string().max(120).default('') })).max(8).default([]),
  options: z.array(optionSchema).max(60).default([]),
});

router.get('/products', ah(async (req, res) => {
  const products = await prisma.product.findMany({
    where: { sellerId: sid(req), deletedAt: null }, orderBy: { updatedAt: 'desc' },
    include: { images: { take: 1, orderBy: { sortOrder: 'asc' } }, category: { select: { name: true } }, inventory: true, _count: { select: { orderItems: true } } },
  });
  res.json({ products });
}));
router.get('/products/:id', ah(async (req, res) => {
  const product = await prisma.product.findFirst({ where: { id: String(req.params.id), sellerId: sid(req), deletedAt: null }, include: { images: { orderBy: { sortOrder: 'asc' } }, options: { orderBy: { sortOrder: 'asc' } }, inventory: true } });
  if (!product) throw notFound('Product');
  res.json({ product });
}));

async function linkOption(o: z.infer<typeof optionSchema>, i: number) {
  const fabric = o.type === 'FABRIC' ? await prisma.fabric.findFirst({ where: { name: { equals: o.label, mode: 'insensitive' } } }) : null;
  const color = o.type === 'COLOR' ? await prisma.color.findFirst({ where: { name: { equals: o.label, mode: 'insensitive' } } }) : null;
  return { ...o, sortOrder: i, fabricId: fabric?.id, colorId: color?.id };
}

router.post('/products', validate(productSchema), ah(async (req, res) => {
  const { images, options, ...d } = req.body as z.infer<typeof productSchema>;
  if (!(await prisma.category.findFirst({ where: { id: d.categoryId, isActive: true } }))) throw badRequest('Choose a valid category.');
  const product = await prisma.product.create({
    data: {
      ...d, slug: uniqueSlug(d.title), sellerId: sid(req),
      images: { create: images.map((im, i) => ({ ...im, sortOrder: i })) },
      options: { create: await Promise.all(options.map(linkOption)) },
      inventory: { create: d.madeToOrder ? [] : d.sizes.map((size) => ({ size, quantity: 0 })) },
    },
  });
  await audit(req.user!.id, 'PRODUCT_CREATED', 'product', product.id, {}, req.ip);
  res.status(201).json({ product });
}));
router.put('/products/:id', validate(productSchema), ah(async (req, res) => {
  const id = String(req.params.id);
  const existing = await prisma.product.findFirst({ where: { id, sellerId: sid(req), deletedAt: null } });
  if (!existing) throw notFound('Product');
  if (existing.status === 'REMOVED') throw forbidden('This listing was removed by moderation and cannot be edited.');
  const { images, options, ...d } = req.body as z.infer<typeof productSchema>;
  const linked = await Promise.all(options.map(linkOption));
  await prisma.$transaction(async (tx) => {
    await tx.product.update({ where: { id }, data: d });
    await tx.productImage.deleteMany({ where: { productId: id } });
    await tx.productImage.createMany({ data: images.map((im, i) => ({ ...im, sortOrder: i, productId: id })) });
    // Options referenced by carts are replaced; carts revalidate on load.
    await tx.customizationOption.deleteMany({ where: { productId: id } });
    await tx.customizationOption.createMany({ data: linked.map((o) => ({ ...o, productId: id })) });
    if (!d.madeToOrder) {
      for (const size of d.sizes) await tx.inventoryItem.upsert({ where: { productId_size: { productId: id, size } }, update: {}, create: { productId: id, size, quantity: 0 } });
      await tx.inventoryItem.deleteMany({ where: { productId: id, size: { notIn: d.sizes } } });
    }
  });
  res.json({ ok: true });
}));
router.delete('/products/:id', ah(async (req, res) => {
  const r = await prisma.product.updateMany({ where: { id: String(req.params.id), sellerId: sid(req), deletedAt: null }, data: { status: 'ARCHIVED', deletedAt: new Date() } });
  if (!r.count) throw notFound('Product');
  res.json({ ok: true });
}));
router.put('/products/:id/inventory', validate(z.object({ items: z.array(z.object({ size: z.string().max(10), quantity: z.coerce.number().int().min(0).max(100000) })).max(12) })), ah(async (req, res) => {
  const id = String(req.params.id);
  const product = await prisma.product.findFirst({ where: { id, sellerId: sid(req), deletedAt: null } });
  if (!product) throw notFound('Product');
  for (const it of req.body.items as { size: string; quantity: number }[]) {
    if (!product.sizes.includes(it.size)) continue;
    await prisma.inventoryItem.upsert({ where: { productId_size: { productId: id, size: it.size } }, update: { quantity: it.quantity }, create: { productId: id, size: it.size, quantity: it.quantity } });
  }
  res.json({ ok: true });
}));

// ── Orders ──
router.get('/orders', ah(async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const where: Prisma.OrderWhereInput = { sellerId: sid(req), status: status === 'active' ? { in: ACTIVE_STATUSES } : status ? (status as never) : { not: 'PLACED' } };
  const orders = await prisma.order.findMany({
    where, orderBy: { createdAt: 'desc' }, take: 100,
    select: {
      id: true, orderNumber: true, status: true, total: true, sellerEarning: true, createdAt: true, estimatedDeliveryDate: true,
      customer: { select: { name: true } }, items: { select: { title: true, quantity: true, imageUrl: true } },
    },
  });
  res.json({ orders: orders.map((o) => ({ ...o, statusLabel: STATUS_LABEL[o.status] })) });
}));

router.get('/customers', ah(async (req, res) => {
  const rows = await prisma.order.groupBy({
    by: ['customerId'], where: { sellerId: sid(req), status: { notIn: ['PLACED', 'CANCELLED'] } },
    _count: true, _sum: { total: true }, _max: { createdAt: true },
  });
  const users = await prisma.user.findMany({ where: { id: { in: rows.map((r) => r.customerId) } }, select: { id: true, name: true } });
  res.json({
    customers: rows.map((r) => ({ id: r.customerId, name: users.find((u) => u.id === r.customerId)?.name ?? 'Customer', orders: r._count, spent: r._sum.total ?? 0, lastOrderAt: r._max.createdAt }))
      .sort((a, b) => b.spent - a.spent),
  });
}));

router.get('/earnings', ah(async (req, res) => {
  const sellerId = sid(req);
  await prisma.sellerSettlement.updateMany({ where: { sellerId, status: 'PENDING', eligibleAt: { lte: new Date() } }, data: { status: 'ELIGIBLE' } });
  const [byStatus, settlements] = await Promise.all([
    prisma.sellerSettlement.groupBy({ by: ['status'], where: { sellerId }, _sum: { netAmount: true, grossAmount: true, commissionAmount: true } }),
    prisma.sellerSettlement.findMany({ where: { sellerId }, orderBy: { createdAt: 'desc' }, take: 100, include: { order: { select: { orderNumber: true, status: true } } } }),
  ]);
  const sum = (s: string) => byStatus.find((b) => b.status === s)?._sum.netAmount ?? 0;
  res.json({
    summary: { paid: sum('PAID'), eligible: sum('ELIGIBLE'), pending: sum('PENDING'), onHold: sum('ON_HOLD'), commission: byStatus.filter((b) => b.status !== 'REVERSED').reduce((s, b) => s + (b._sum.commissionAmount ?? 0), 0) },
    settlements,
    commissionRatePercent: (await getSettings()).commissionRatePercent,
  });
}));

router.get('/analytics', ah(async (req, res) => {
  const sellerId = sid(req);
  const since = new Date(); since.setMonth(since.getMonth() - 5); since.setDate(1); since.setHours(0, 0, 0, 0);
  const [orders, byStatus, topProducts, load, delivered] = await Promise.all([
    prisma.order.findMany({ where: { sellerId, status: { notIn: ['PLACED', 'CANCELLED'] }, createdAt: { gte: since } }, select: { createdAt: true, total: true, sellerEarning: true } }),
    prisma.order.groupBy({ by: ['status'], where: { sellerId, status: { not: 'PLACED' } }, _count: true }),
    prisma.orderItem.groupBy({ by: ['productId', 'title'], where: { order: { sellerId, status: { notIn: ['PLACED', 'CANCELLED'] } } }, _sum: { quantity: true, lineTotal: true }, orderBy: { _sum: { lineTotal: 'desc' } }, take: 5 }),
    getSellerLoad(sellerId),
    prisma.order.findMany({ where: { sellerId, status: 'DELIVERED', deliveredAt: { not: null } }, select: { createdAt: true, deliveredAt: true }, take: 200 }),
  ]);
  const months: { month: string; sales: number; orders: number; earnings: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(since); d.setMonth(since.getMonth() + i);
    const key = d.toLocaleString('en-IN', { month: 'short', year: '2-digit' });
    const inMonth = orders.filter((o) => o.createdAt.getMonth() === d.getMonth() && o.createdAt.getFullYear() === d.getFullYear());
    months.push({ month: key, sales: inMonth.reduce((s, o) => s + o.total, 0), orders: inMonth.length, earnings: inMonth.reduce((s, o) => s + o.sellerEarning, 0) });
  }
  const total = byStatus.reduce((s, b) => s + b._count, 0);
  const completed = byStatus.find((b) => b.status === 'DELIVERED')?._count ?? 0;
  const cancelled = byStatus.filter((b) => ['CANCELLED', 'REJECTED'].includes(b.status)).reduce((s, b) => s + b._count, 0);
  const avgFulfilmentDays = delivered.length ? delivered.reduce((s, o) => s + (o.deliveredAt!.getTime() - o.createdAt.getTime()) / 86_400_000, 0) / delivered.length : null;
  const seller = await prisma.sellerProfile.findUniqueOrThrow({ where: { id: sellerId }, select: { ratingAvg: true, ratingCount: true } });
  const lowStock = await prisma.inventoryItem.findMany({ where: { product: { sellerId, deletedAt: null, madeToOrder: false }, quantity: { lte: 2 } }, select: { size: true, quantity: true, product: { select: { id: true, title: true } } }, take: 10 });
  res.json({
    months,
    byStatus: byStatus.map((b) => ({ status: b.status, label: STATUS_LABEL[b.status], count: b._count })),
    topProducts: topProducts.map((t) => ({ productId: t.productId, title: t.title, units: t._sum.quantity ?? 0, revenue: t._sum.lineTotal ?? 0 })),
    completionRate: total ? completed / total : null,
    cancellationRate: total ? cancelled / total : null,
    avgFulfilmentDays,
    rating: { avg: Number(seller.ratingAvg), count: seller.ratingCount },
    load,
    lowStock,
    conversion: null, // requires product-view tracking (planned)
  });
}));

router.get('/reviews', ah(async (req, res) => {
  res.json({
    reviews: await prisma.review.findMany({
      where: { sellerId: sid(req), status: 'PUBLISHED' }, orderBy: { createdAt: 'desc' }, take: 100,
      select: { id: true, rating: true, text: true, createdAt: true, customer: { select: { name: true } }, product: { select: { title: true, slug: true } } },
    }),
  });
}));

// ── Quotes ──
router.get('/quotes', ah(async (req, res) => {
  const quotes = await prisma.quoteRequest.findMany({
    where: { sellerId: sid(req) }, orderBy: { createdAt: 'desc' }, take: 100,
    include: { customer: { select: { name: true } }, product: { select: { title: true, basePrice: true } } },
  });
  const mIds = quotes.map((q) => q.measurementId).filter(Boolean) as string[];
  const measurements = await prisma.measurement.findMany({ where: { id: { in: mIds } } });
  res.json({ quotes: quotes.map((q) => ({ ...q, measurement: measurements.find((m) => m.id === q.measurementId) ?? null })) });
}));
router.post('/quotes/:id/respond', validate(z.object({
  action: z.enum(['quote', 'decline']),
  price: z.coerce.number().min(1).max(1_000_000).optional(),
  days: z.coerce.number().int().min(1).max(180).optional(),
  note: z.string().trim().max(1000).optional(),
})), ah(async (req, res) => {
  const quote = await prisma.quoteRequest.findFirst({ where: { id: String(req.params.id), sellerId: sid(req), status: 'REQUESTED' } });
  if (!quote) throw notFound('Quote request');
  if (req.body.action === 'quote' && (!req.body.price || !req.body.days)) throw badRequest('Add a price and production time.');
  await prisma.quoteRequest.update({
    where: { id: quote.id },
    data: req.body.action === 'quote'
      ? { status: 'QUOTED', quotedPrice: Math.round(req.body.price * 100), quotedDays: req.body.days, sellerNote: req.body.note }
      : { status: 'DECLINED', sellerNote: req.body.note },
  });
  await notify(quote.customerId, 'QUOTE_UPDATE', req.body.action === 'quote' ? 'You received a quote' : 'Quote declined', req.body.action === 'quote' ? `A designer quoted ₹${req.body.price} for your custom design.` : 'The designer could not take this request.', '/profile?tab=quotes');
  res.json({ ok: true });
}));
