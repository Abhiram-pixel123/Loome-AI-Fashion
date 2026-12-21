import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import { deliverEmail, type EmailMessage } from '../services/email/index.js';
import { failPayment } from '../services/orders.js';

/** Unpaid checkouts are released after this long so they stop holding seller capacity. */
export const UNPAID_CHECKOUT_MINUTES = 30;

export const handlers = {
  /** Sends one email through the configured provider (retried by the queue on failure). */
  'email.send': async (msg: EmailMessage) => {
    await deliverEmail(msg);
  },

  /** Marks settlements whose return window has passed as eligible for payout. */
  'settlements.sweep': async () => {
    const r = await prisma.sellerSettlement.updateMany({ where: { status: 'PENDING', eligibleAt: { lte: new Date() } }, data: { status: 'ELIGIBLE' } });
    if (r.count) logger.info({ count: r.count }, 'settlements became eligible');
    return { eligible: r.count };
  },

  /** Cancels checkouts that were never paid, so they stop counting against seller capacity. */
  'payments.expireUnpaid': async () => {
    const cutoff = new Date(Date.now() - UNPAID_CHECKOUT_MINUTES * 60_000);
    const stale = await prisma.payment.findMany({ where: { status: 'CREATED', createdAt: { lt: cutoff } }, select: { id: true }, take: 500 });
    for (const p of stale) await failPayment(p.id, 'Checkout expired before payment');
    if (stale.length) logger.info({ count: stale.length }, 'expired unpaid checkouts');
    return { expired: stale.length };
  },
} satisfies Record<string, (data: never) => Promise<unknown>>;

export type JobName = keyof typeof handlers;
export type JobData<N extends JobName> = Parameters<(typeof handlers)[N]>[0];

/** Recurring jobs: run by the worker (or in-process in development). */
export const SCHEDULES: { name: JobName; everyMs: number }[] = [
  { name: 'settlements.sweep', everyMs: 15 * 60_000 },
  { name: 'payments.expireUnpaid', everyMs: 5 * 60_000 },
];
