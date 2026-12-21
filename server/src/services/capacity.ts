import type { OrderStatus, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { getSettings } from '../lib/settings.js';

/** Orders that occupy a seller's production capacity. */
export const ACTIVE_STATUSES: OrderStatus[] = [
  'PAYMENT_CONFIRMED', 'SELLER_ACCEPTED', 'MATERIAL_PREPARATION', 'CUTTING',
  'STITCHING', 'EMBROIDERY', 'QUALITY_CHECK', 'PACKAGING',
];

export interface SellerLoad {
  activeOrders: number;
  pendingAcceptance: number;
  maxActiveOrders: number;
  dailyCapacity: number;
  avgProductionDays: number;
  availableSlots: number;
  utilization: number; // 0..1+
  level: 'available' | 'busy' | 'full' | 'paused';
  acceptingOrders: boolean;
  queueDelayDays: number;
}

type Db = Prisma.TransactionClient | typeof prisma;

export async function getSellerLoad(sellerId: string, db: Db = prisma): Promise<SellerLoad> {
  const [cap, grouped, settings] = await Promise.all([
    db.sellerCapacity.findUnique({ where: { sellerId } }),
    db.order.groupBy({ by: ['status'], where: { sellerId, status: { in: ACTIVE_STATUSES } }, _count: true }),
    getSettings(),
  ]);
  const c = cap ?? { maxActiveOrders: 20, dailyCapacity: 3, avgProductionDays: 7, autoPause: true, manuallyPaused: false };
  const activeOrders = grouped.reduce((s, g) => s + g._count, 0);
  const pendingAcceptance = grouped.find((g) => g.status === 'PAYMENT_CONFIRMED')?._count ?? 0;
  const utilization = c.maxActiveOrders > 0 ? activeOrders / c.maxActiveOrders : 1;
  const full = activeOrders >= c.maxActiveOrders;
  const acceptingOrders = !c.manuallyPaused && !(c.autoPause && full);
  const level = c.manuallyPaused ? 'paused' : full ? 'full' : utilization >= settings.capacityWarnThreshold ? 'busy' : 'available';
  return {
    activeOrders,
    pendingAcceptance,
    maxActiveOrders: c.maxActiveOrders,
    dailyCapacity: c.dailyCapacity,
    avgProductionDays: c.avgProductionDays,
    availableSlots: Math.max(0, c.maxActiveOrders - activeOrders),
    utilization: Math.round(utilization * 100) / 100,
    level,
    acceptingOrders,
    // Orders ahead in the queue push the start date back.
    queueDelayDays: c.dailyCapacity > 0 ? Math.ceil(activeOrders / c.dailyCapacity) : activeOrders,
  };
}

/** Delivery estimate = production time + queue delay + shipping days. */
export async function estimateDelivery(sellerId: string, productionDays: number, db: Db = prisma) {
  const [load, settings] = await Promise.all([getSellerLoad(sellerId, db), getSettings()]);
  const productionTotal = productionDays + load.queueDelayDays;
  const totalDays = productionTotal + settings.shippingDays;
  const date = new Date(Date.now() + totalDays * 86_400_000);
  return { productionDays: productionTotal, shippingDays: settings.shippingDays, totalDays, estimatedDate: date, load };
}

/** Suggest other verified, accepting sellers in the same category when a seller is full. */
export async function alternativeSellers(excludeSellerId: string, categoryId?: string, limit = 3) {
  const candidates = await prisma.sellerProfile.findMany({
    where: {
      id: { not: excludeSellerId },
      status: 'APPROVED',
      deletedAt: null,
      ...(categoryId ? { products: { some: { categoryId, status: 'ACTIVE' } } } : {}),
    },
    orderBy: [{ ratingAvg: 'desc' }],
    take: limit * 3,
    select: { id: true, businessName: true, slug: true, city: true, ratingAvg: true, avatarUrl: true, isVerified: true },
  });
  const out = [];
  for (const s of candidates) {
    const load = await getSellerLoad(s.id);
    if (load.acceptingOrders) out.push({ ...s, level: load.level });
    if (out.length >= limit) break;
  }
  return out;
}
