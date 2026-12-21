import { cacheGet } from '../lib/cache.js';
import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ah, paginate } from '../lib/http.js';
import { notFound } from '../lib/errors.js';
import { validate, q } from '../middleware/validate.js';
import { estimateDelivery, getSellerLoad, alternativeSellers } from '../services/capacity.js';

export const router = Router();

/** Only approved sellers' active products are public. */
export const publicProductWhere: Prisma.ProductWhereInput = {
  status: 'ACTIVE',
  deletedAt: null,
  seller: { status: 'APPROVED', deletedAt: null },
};

export const productCardSelect = {
  id: true, title: true, slug: true, basePrice: true, isCustomizable: true, madeToOrder: true, productionDays: true,
  ratingAvg: true, ratingCount: true, garmentType: true, tags: true,
  images: { select: { url: true, alt: true }, orderBy: { sortOrder: 'asc' }, take: 1 },
  category: { select: { name: true, slug: true } },
  seller: { select: { id: true, businessName: true, slug: true, city: true, state: true, isVerified: true } },
} satisfies Prisma.ProductSelect;

const sellerPublicSelect = {
  id: true, businessName: true, slug: true, sellerType: true, tagline: true, bio: true, specializations: true, services: true,
  city: true, state: true, experienceYears: true, startingPrice: true, pricingInfo: true, avatarUrl: true, coverUrl: true,
  isVerified: true, verifiedAt: true, ratingAvg: true, ratingCount: true, createdAt: true,
  capacity: { select: { avgProductionDays: true } },
} satisfies Prisma.SellerProfileSelect;

router.get('/categories', cacheGet('catalog'), ah(async (_req, res) => {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, name: true, slug: true, description: true, _count: { select: { products: { where: publicProductWhere } } } },
  });
  res.json({ categories });
}));

router.get('/fabrics', cacheGet('catalog'), ah(async (_req, res) => {
  res.json({ fabrics: await prisma.fabric.findMany({ orderBy: { name: 'asc' } }), colors: await prisma.color.findMany({ orderBy: { name: 'asc' } }) });
}));

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().max(60).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  city: z.string().max(60).optional(),
  seller: z.string().max(80).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  customizable: z.enum(['true', 'false']).optional(),
  verified: z.enum(['true', 'false']).optional(),
  maxDays: z.coerce.number().int().min(1).max(120).optional(),
  fabric: z.string().max(40).optional(),
  featured: z.enum(['true']).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'rating', 'fastest']).default('newest'),
  page: z.coerce.number().optional(),
  pageSize: z.coerce.number().optional(),
});

router.get('/products', cacheGet('catalog'), validate(listQuery, 'query'), ah(async (req, res) => {
  const f = q<z.infer<typeof listQuery>>(req);
  const { skip, take, page, pageSize } = paginate(f, 48);
  const and: Prisma.ProductWhereInput[] = [publicProductWhere];
  if (f.q) {
    const words = f.q.split(/\s+/).filter((w) => w.length > 1).slice(0, 6);
    for (const w of words) {
      and.push({
        OR: [
          { title: { contains: w, mode: 'insensitive' } },
          { description: { contains: w, mode: 'insensitive' } },
          { tags: { has: w.toLowerCase() } },
          { category: { name: { contains: w, mode: 'insensitive' } } },
          { seller: { businessName: { contains: w, mode: 'insensitive' } } },
          { seller: { city: { contains: w, mode: 'insensitive' } } },
          { options: { some: { type: 'FABRIC', label: { contains: w, mode: 'insensitive' } } } },
        ],
      });
    }
  }
  if (f.category) and.push({ category: { slug: f.category } });
  if (f.minPrice != null) and.push({ basePrice: { gte: Math.round(f.minPrice * 100) } });
  if (f.maxPrice != null) and.push({ basePrice: { lte: Math.round(f.maxPrice * 100) } });
  if (f.city) and.push({ seller: { city: { equals: f.city, mode: 'insensitive' } } });
  if (f.seller) and.push({ seller: { slug: f.seller } });
  if (f.minRating) and.push({ ratingAvg: { gte: f.minRating } });
  if (f.customizable) and.push({ isCustomizable: f.customizable === 'true' });
  if (f.verified === 'true') and.push({ seller: { isVerified: true } });
  if (f.maxDays) and.push({ productionDays: { lte: f.maxDays } });
  if (f.fabric) and.push({ options: { some: { type: 'FABRIC', label: { contains: f.fabric, mode: 'insensitive' } } } });
  if (f.featured) and.push({ isFeatured: true });

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    f.sort === 'price_asc' ? [{ basePrice: 'asc' }]
    : f.sort === 'price_desc' ? [{ basePrice: 'desc' }]
    : f.sort === 'rating' ? [{ ratingAvg: 'desc' }, { ratingCount: 'desc' }]
    : f.sort === 'fastest' ? [{ productionDays: 'asc' }]
    : [{ createdAt: 'desc' }];

  const where = { AND: and };
  const [items, total] = await Promise.all([
    prisma.product.findMany({ where, orderBy, skip, take, select: productCardSelect }),
    prisma.product.count({ where }),
  ]);
  res.json({ items, total, page, pageSize });
}));

router.get('/products/cities', cacheGet('catalog'), ah(async (_req, res) => {
  const rows = await prisma.sellerProfile.findMany({ where: { status: 'APPROVED' }, distinct: ['city'], select: { city: true }, orderBy: { city: 'asc' } });
  res.json({ cities: rows.map((r) => r.city) });
}));

router.get('/products/:idOrSlug', cacheGet('catalog'), ah(async (req, res) => {
  const key = String(req.params.idOrSlug);
  const isUuid = /^[0-9a-f-]{36}$/i.test(key);
  const product = await prisma.product.findFirst({
    where: { ...publicProductWhere, ...(isUuid ? { id: key } : { slug: key }) },
    include: {
      images: { orderBy: { sortOrder: 'asc' } },
      category: { select: { id: true, name: true, slug: true } },
      options: { orderBy: [{ type: 'asc' }, { sortOrder: 'asc' }], include: { fabric: true, color: true } },
      inventory: { select: { size: true, quantity: true } },
      seller: { select: sellerPublicSelect },
    },
  });
  if (!product) throw notFound('Product');
  const [reviews, estimate] = await Promise.all([
    prisma.review.findMany({
      where: { productId: product.id, status: 'PUBLISHED' },
      orderBy: { createdAt: 'desc' }, take: 20,
      select: { id: true, rating: true, text: true, images: true, createdAt: true, customer: { select: { name: true } } },
    }),
    estimateDelivery(product.sellerId, product.productionDays),
  ]);
  const alternatives = estimate.load.acceptingOrders ? [] : await alternativeSellers(product.sellerId, product.categoryId);
  res.json({
    product,
    reviews: reviews.map((r) => ({ ...r, customer: { name: r.customer.name.split(' ')[0] } })),
    estimate: {
      productionDays: estimate.productionDays, shippingDays: estimate.shippingDays, totalDays: estimate.totalDays,
      estimatedDate: estimate.estimatedDate, level: estimate.load.level, acceptingOrders: estimate.load.acceptingOrders,
    },
    alternatives,
  });
}));

const designerQuery = z.object({
  q: z.string().trim().max(100).optional(),
  city: z.string().max(60).optional(),
  type: z.enum(['DESIGNER', 'TAILOR', 'BOUTIQUE', 'CREATOR']).optional(),
  specialization: z.string().max(60).optional(),
  verified: z.enum(['true']).optional(),
  sort: z.enum(['rating', 'price', 'newest']).default('rating'),
  page: z.coerce.number().optional(),
  pageSize: z.coerce.number().optional(),
});

router.get('/designers', cacheGet('catalog'), validate(designerQuery, 'query'), ah(async (req, res) => {
  const f = q<z.infer<typeof designerQuery>>(req);
  const { skip, take, page, pageSize } = paginate(f, 48);
  const and: Prisma.SellerProfileWhereInput[] = [{ status: 'APPROVED', deletedAt: null }];
  if (f.q) {
    and.push({
      OR: [
        { businessName: { contains: f.q, mode: 'insensitive' } },
        { bio: { contains: f.q, mode: 'insensitive' } },
        { city: { contains: f.q, mode: 'insensitive' } },
        { specializations: { has: f.q.toLowerCase() } },
      ],
    });
  }
  if (f.city) and.push({ city: { equals: f.city, mode: 'insensitive' } });
  if (f.type) and.push({ sellerType: f.type });
  if (f.specialization) and.push({ specializations: { has: f.specialization.toLowerCase() } });
  if (f.verified) and.push({ isVerified: true });
  const orderBy: Prisma.SellerProfileOrderByWithRelationInput =
    f.sort === 'price' ? { startingPrice: 'asc' } : f.sort === 'newest' ? { createdAt: 'desc' } : { ratingAvg: 'desc' };
  const where = { AND: and };
  const [rows, total] = await Promise.all([
    prisma.sellerProfile.findMany({
      where, orderBy, skip, take,
      select: { ...sellerPublicSelect, portfolio: { select: { imageUrl: true, title: true }, take: 3, orderBy: { sortOrder: 'asc' } } },
    }),
    prisma.sellerProfile.count({ where }),
  ]);
  const items = await Promise.all(rows.map(async (s) => ({ ...s, load: { level: (await getSellerLoad(s.id)).level } })));
  res.json({ items, total, page, pageSize });
}));

router.get('/designers/:slug', cacheGet('catalog'), ah(async (req, res) => {
  const seller = await prisma.sellerProfile.findFirst({
    where: { slug: String(req.params.slug), status: 'APPROVED', deletedAt: null },
    select: { ...sellerPublicSelect, userId: false, portfolio: { orderBy: { sortOrder: 'asc' } } },
  });
  if (!seller) throw notFound('Designer');
  const [products, reviews, load] = await Promise.all([
    prisma.product.findMany({ where: { ...publicProductWhere, sellerId: seller.id }, select: productCardSelect, orderBy: { createdAt: 'desc' }, take: 24 }),
    prisma.review.findMany({
      where: { sellerId: seller.id, status: 'PUBLISHED' }, orderBy: { createdAt: 'desc' }, take: 10,
      select: { id: true, rating: true, text: true, createdAt: true, customer: { select: { name: true } }, product: { select: { title: true } } },
    }),
    getSellerLoad(seller.id),
  ]);
  res.json({
    seller,
    products,
    reviews: reviews.map((r) => ({ ...r, customer: { name: r.customer.name.split(' ')[0] } })),
    availability: { level: load.level, acceptingOrders: load.acceptingOrders, availableSlots: load.availableSlots, queueDelayDays: load.queueDelayDays },
  });
}));
