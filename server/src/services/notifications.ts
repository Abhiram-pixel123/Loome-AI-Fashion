import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { email } from './email/index.js';
import { publish } from '../lib/events.js';

type Tx = Prisma.TransactionClient;

/**
 * Notification fan-out. In-app notifications are stored now; email goes
 * through the email provider; SMS/WhatsApp are future channels behind the
 * same function.
 */
export async function notify(
  userId: string,
  type: string,
  title: string,
  body: string,
  link?: string,
  opts: { email?: boolean; tx?: Tx } = {},
) {
  const db = opts.tx ?? prisma;
  await db.notification.create({ data: { userId, type, title, body, link } });
  const live = () => publish(userId, { type: 'notification', title, body, link }).catch(() => undefined);
  // Inside a transaction the row is not visible yet, so the live hint is sent a moment later.
  if (opts.tx) setTimeout(live, 300).unref(); else await live();
  if (opts.email) {
    const user = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (user) await email.send({ to: user.email, subject: `LOOME: ${title}`, text: body });
  }
}
