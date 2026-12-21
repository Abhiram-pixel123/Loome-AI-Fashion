import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ah } from '../lib/http.js';
import { badRequest, notFound } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { priceLine } from '../services/pricing.js';
import { publicProductWhere, productCardSelect } from './catalog.js';
import { notify } from '../services/notifications.js';

export const router = Router();
router.use(requireAuth);

const uuid = z.uuid();

// ── Profile ──
router.patch('/profile', validate(z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().regex(/^\+?[0-9]{10,13}$/).optional(),
  stylePreferences: z.object({
    occasions: z.array(z.string().max(30)).max(10).optional(),
    colors: z.array(z.string().max(30)).max(10).optional(),
    styles: z.array(z.string().max(30)).max(10).optional(),
  }).optional(),
})), ah(async (req, res) => {
  const { stylePreferences, ...rest } = req.body;
  await prisma.user.update({ where: { id: req.user!.id }, data: rest });
  if (stylePreferences && req.user!.role === 'CUSTOMER') {
    await prisma.customerProfile.upsert({
      where: { userId: req.user!.id }, update: { stylePreferences }, create: { userId: req.user!.id, stylePreferences },
    });
  }
  res.json({ ok: true });
}));

router.get('/profile', ah(async (req, res) => {
  const profile = await prisma.customerProfile.findUnique({ where: { userId: req.user!.id } });
  res.json({ profile });
}));

// ── Addresses ──
const addressSchema = z.object({
  label: z.string().trim().max(30).default('Home'),
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^\+?[0-9]{10,13}$/, 'Enter a valid phone number'),
  line1: z.string().trim().min(3).max(120),
  line2: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  postalCode: z.string().trim().regex(/^[1-9][0-9]{5}$/, 'Enter a 6-digit PIN code'),
  isDefault: z.boolean().default(false),
});

router.get('/addresses', ah(async (req, res) => {
  res.json({ addresses: await prisma.address.findMany({ where: { userId: req.user!.id, deletedAt: null }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] }) });
}));
router.post('/addresses', validate(addressSchema), ah(async (req, res) => {
  const count = await prisma.address.count({ where: { userId: req.user!.id, deletedAt: null } });
  const isDefault = req.body.isDefault || count === 0;
  if (isDefault) await prisma.address.updateMany({ where: { userId: req.user!.id }, data: { isDefault: false } });
  const address = await prisma.address.create({ data: { ...req.body, isDefault, userId: req.user!.id } });
  res.status(201).json({ address });
}));
router.delete('/addresses/:id', ah(async (req, res) => {
  const r = await prisma.address.updateMany({ where: { id: String(req.params.id), userId: req.user!.id }, data: { deletedAt: new Date(), isDefault: false } });
  if (!r.count) throw notFound('Address');
  res.json({ ok: true });
}));

// ── Measurements (private) ──
const cm = z.coerce.number().min(10).max(250).optional();
const measurementSchema = z.object({
  label: z.string().trim().min(1).max(40).default('My measurements'),
  unit: z.enum(['cm', 'in']).default('cm'),
  chest: cm, waist: cm, hips: cm, shoulder: cm, sleeveLength: cm, inseam: cm,
  height: z.coerce.number().min(50).max(250).optional(),
  notes: z.string().max(300).optional(),
});
router.get('/measurements', ah(async (req, res) => {
  res.json({ measurements: await prisma.measurement.findMany({ where: { userId: req.user!.id, deletedAt: null }, orderBy: { createdAt: 'desc' } }) });
}));
router.post('/measurements', validate(measurementSchema), ah(async (req, res) => {
  res.status(201).json({ measurement: await prisma.measurement.create({ data: { ...req.body, userId: req.user!.id } }) });
}));
router.put('/measurements/:id', validate(measurementSchema), ah(async (req, res) => {
  const r = await prisma.measurement.updateMany({ where: { id: String(req.params.id), userId: req.user!.id, deletedAt: null }, data: req.body });
  if (!r.count) throw notFound('Measurement');
  res.json({ ok: true });
}));
router.delete('/measurements/:id', ah(async (req, res) => {
  const r = await prisma.measurement.updateMany({ where: { id: String(req.params.id), userId: req.user!.id }, data: { deletedAt: new Date() } });
  if (!r.count) throw notFound('Measurement');
  res.json({ ok: true });
}));

// ── Favorites ──
router.get('/favorites', ah(async (req, res) => {
  const favs = await prisma.favorite.findMany({
    where: { userId: req.user!.id, product: publicProductWhere },
    orderBy: { createdAt: 'desc' }, select: { productId: true, product: { select: productCardSelect } },
  });
  res.json({ items: favs.map((f) => f.product), ids: favs.map((f) => f.productId) });
}));
router.post('/favorites/:productId', ah(async (req, res) => {
  const productId = uuid.parse(req.params.productId);
  const p = await prisma.product.findFirst({ where: { id: productId, ...publicProductWhere } });
  if (!p) throw notFound('Product');
  await prisma.favorite.upsert({ where: { userId_productId: { userId: req.user!.id, productId } }, update: {}, create: { userId: req.user!.id, productId } });
  res.json({ ok: true });
}));
router.delete('/favorites/:productId', ah(async (req, res) => {
  await prisma.favorite.deleteMany({ where: { userId: req.user!.id, productId: String(req.params.productId) } });
  res.json({ ok: true });
}));

// ── Cart ──
async function loadCart(userId: string) {
  const items = await prisma.cartItem.findMany({
    where: { userId },
    orderBy: { createdAt: 'asc' },
    include: {
      product: {
        include: {
          options: true, inventory: true,
          images: { take: 1, orderBy: { sortOrder: 'asc' } },
          seller: { select: { id: true, businessName: true, slug: true, isVerified: true, status: true } },
        },
      },
      quote: true,
      measurement: { select: { id: true, label: true } },
    },
  });
  const lines = items.map((i) => {
    const available = i.product.status === 'ACTIVE' && !i.product.deletedAt && i.product.seller.status === 'APPROVED';
    let unitPrice = i.product.basePrice;
    let selected: { type: string; label: string; priceDelta: number }[] = [];
    let problem: string | null = available ? null : 'This item is no longer available.';
    try {
      const p = priceLine(i.product, i.optionIds, i.quote);
      unitPrice = p.unitPrice;
      selected = p.selected.map((o) => ({ type: o.type, label: o.label, priceDelta: o.priceDelta }));
    } catch (e) {
      problem = (e as Error).message;
    }
    if (!problem && !i.product.madeToOrder && i.size) {
      const stock = i.product.inventory.find((s) => s.size === i.size)?.quantity ?? 0;
      if (stock < i.quantity) problem = stock ? `Only ${stock} left in size ${i.size}.` : `Size ${i.size} is out of stock.`;
    }
    return {
      id: i.id, quantity: i.quantity, size: i.size, notes: i.notes, quoteId: i.quoteId, measurement: i.measurement,
      unitPrice, lineTotal: unitPrice * i.quantity, selected, problem,
      product: {
        id: i.product.id, title: i.product.title, slug: i.product.slug, image: i.product.images[0]?.url ?? null,
        garmentType: i.product.garmentType, productionDays: i.product.productionDays, seller: i.product.seller,
      },
    };
  });
  const subtotal = lines.filter((l) => !l.problem).reduce((s, l) => s + l.lineTotal, 0);
  return { lines, subtotal, count: lines.reduce((s, l) => s + l.quantity, 0) };
}

router.get('/cart', ah(async (req, res) => res.json(await loadCart(req.user!.id))));

const cartAdd = z.object({
  productId: uuid,
  quantity: z.coerce.number().int().min(1).max(10).default(1),
  size: z.string().max(10).optional(),
  optionIds: z.array(uuid).max(12).default([]),
  measurementId: uuid.optional(),
  notes: z.string().max(500).optional(),
});
router.post('/cart', requireRole('CUSTOMER'), validate(cartAdd), ah(async (req, res) => {
  const d = req.body as z.infer<typeof cartAdd>;
  const product = await prisma.product.findFirst({ where: { id: d.productId, ...publicProductWhere }, include: { options: true } });
  if (!product) throw notFound('Product');
  if (product.sizes.length && !d.size && !d.measurementId) throw badRequest('Please choose a size or add your measurements.');
  if (d.size && !product.sizes.includes(d.size)) throw badRequest('That size is not available.');
  if (d.measurementId) {
    const m = await prisma.measurement.findFirst({ where: { id: d.measurementId, userId: req.user!.id, deletedAt: null } });
    if (!m) throw badRequest('Measurement profile not found.');
  }
  priceLine(product, d.optionIds); // validates options
  const sameLine = await prisma.cartItem.findFirst({
    where: { userId: req.user!.id, productId: d.productId, size: d.size ?? null, quoteId: null, measurementId: d.measurementId ?? null },
  });
  if (sameLine && JSON.stringify([...sameLine.optionIds].sort()) === JSON.stringify([...d.optionIds].sort()) && !d.notes) {
    await prisma.cartItem.update({ where: { id: sameLine.id }, data: { quantity: Math.min(10, sameLine.quantity + d.quantity) } });
  } else {
    await prisma.cartItem.create({ data: { ...d, userId: req.user!.id } });
  }
  res.status(201).json(await loadCart(req.user!.id));
}));
router.patch('/cart/:id', validate(z.object({ quantity: z.coerce.number().int().min(1).max(10) })), ah(async (req, res) => {
  const r = await prisma.cartItem.updateMany({ where: { id: String(req.params.id), userId: req.user!.id, quoteId: null }, data: { quantity: req.body.quantity } });
  if (!r.count) throw notFound('Cart item');
  res.json(await loadCart(req.user!.id));
}));
router.delete('/cart/:id', ah(async (req, res) => {
  await prisma.cartItem.deleteMany({ where: { id: String(req.params.id), userId: req.user!.id } });
  res.json(await loadCart(req.user!.id));
}));

export { loadCart };

// ── Quotes (customer side) ──
const quoteSchema = z.object({
  productId: uuid,
  optionIds: z.array(uuid).max(12).default([]),
  measurementId: uuid.optional(),
  message: z.string().trim().max(1000).optional(),
});
router.post('/quotes', requireRole('CUSTOMER'), validate(quoteSchema), ah(async (req, res) => {
  const d = req.body as z.infer<typeof quoteSchema>;
  const product = await prisma.product.findFirst({ where: { id: d.productId, ...publicProductWhere }, include: { options: true, seller: true } });
  if (!product) throw notFound('Product');
  if (!product.isCustomizable) throw badRequest('This product does not accept custom quotes.');
  const { selected, unitPrice } = priceLine(product, d.optionIds);
  if (d.measurementId && !(await prisma.measurement.findFirst({ where: { id: d.measurementId, userId: req.user!.id } }))) throw badRequest('Measurement not found.');
  const quote = await prisma.quoteRequest.create({
    data: {
      customerId: req.user!.id, sellerId: product.sellerId, productId: product.id, measurementId: d.measurementId, message: d.message,
      spec: { options: selected.map((o) => ({ id: o.id, type: o.type, label: o.label, value: o.value })), listPrice: unitPrice },
    },
  });
  await notify(product.seller.userId, 'QUOTE_REQUESTED', 'New quote request', `A customer requested a quote for "${product.title}".`, '/seller/quotes');
  res.status(201).json({ quote });
}));
router.get('/quotes', ah(async (req, res) => {
  const quotes = await prisma.quoteRequest.findMany({
    where: { customerId: req.user!.id }, orderBy: { createdAt: 'desc' },
    include: { product: { select: { title: true, slug: true, images: { take: 1 } } }, seller: { select: { businessName: true, slug: true } }, cartItem: { select: { id: true } } },
  });
  res.json({ quotes });
}));
router.post('/quotes/:id/accept', requireRole('CUSTOMER'), ah(async (req, res) => {
  const quote = await prisma.quoteRequest.findFirst({ where: { id: String(req.params.id), customerId: req.user!.id } });
  if (!quote) throw notFound('Quote');
  if (quote.status !== 'QUOTED') throw badRequest('This quote cannot be accepted right now.');
  const spec = quote.spec as { options?: { id: string }[] };
  await prisma.$transaction([
    prisma.quoteRequest.update({ where: { id: quote.id }, data: { status: 'ACCEPTED' } }),
    prisma.cartItem.create({
      data: { userId: req.user!.id, productId: quote.productId, quantity: 1, optionIds: (spec.options ?? []).map((o) => o.id), measurementId: quote.measurementId, quoteId: quote.id, notes: quote.message },
    }),
  ]);
  res.json({ ok: true });
}));
router.post('/quotes/:id/decline', ah(async (req, res) => {
  const r = await prisma.quoteRequest.updateMany({ where: { id: String(req.params.id), customerId: req.user!.id, status: { in: ['REQUESTED', 'QUOTED'] } }, data: { status: 'DECLINED' } });
  if (!r.count) throw notFound('Quote');
  res.json({ ok: true });
}));

// ── Notifications ──
router.get('/notifications', ah(async (req, res) => {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
    prisma.notification.count({ where: { userId: req.user!.id, readAt: null } }),
  ]);
  res.json({ items, unread });
}));
router.post('/notifications/read-all', ah(async (req, res) => {
  await prisma.notification.updateMany({ where: { userId: req.user!.id, readAt: null }, data: { readAt: new Date() } });
  res.json({ ok: true });
}));
