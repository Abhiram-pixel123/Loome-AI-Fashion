import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ah } from '../lib/http.js';
import { badRequest, notFound } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { notify } from '../services/notifications.js';
import { publish } from '../lib/events.js';

const messageSelect = {
  id: true, senderId: true, body: true, attachmentUrl: true, readAt: true, createdAt: true,
  attachmentFile: { select: { id: true, mimeType: true, originalName: true, sizeBytes: true } },
} as const;

/** Chat attachments are private files, served by /api/uploads/:id only to the two people in the conversation. */
const shape = <T extends { attachmentFile: { id: string } | null }>({ attachmentFile: f, ...m }: T) => ({ ...m, attachment: f ? { ...f, url: `/api/uploads/${f.id}` } : null });

export const router = Router();
router.use(requireAuth);

/** A user can only see conversations they are a party to. */
function partyFilter(req: Request) {
  const u = req.user!;
  if (u.role === 'SELLER') return { sellerId: u.sellerId ?? '__none__' };
  if (u.role === 'CUSTOMER') return { customerId: u.id };
  return { id: '__none__' }; // admins use moderation tools, not inboxes
}

router.get('/', ah(async (req, res) => {
  const convos = await prisma.conversation.findMany({
    where: partyFilter(req), orderBy: { lastMessageAt: 'desc' }, take: 50,
    include: {
      customer: { select: { id: true, name: true } },
      seller: { select: { id: true, businessName: true, slug: true, avatarUrl: true, userId: true } },
      order: { select: { id: true, orderNumber: true } },
      product: { select: { id: true, title: true, slug: true } },
      messages: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });
  const uid = req.user!.id;
  const withUnread = await Promise.all(convos.map(async (c) => ({
    ...c,
    seller: { id: c.seller.id, businessName: c.seller.businessName, slug: c.seller.slug, avatarUrl: c.seller.avatarUrl },
    unread: await prisma.message.count({ where: { conversationId: c.id, senderId: { not: uid }, readAt: null } }),
  })));
  res.json({ conversations: withUnread });
}));

const startSchema = z.object({
  sellerId: z.uuid(),
  productId: z.uuid().optional(),
  orderId: z.uuid().optional(),
  body: z.string().trim().min(1).max(2000),
});
router.post('/', requireRole('CUSTOMER'), validate(startSchema), ah(async (req, res) => {
  const d = req.body as z.infer<typeof startSchema>;
  const seller = await prisma.sellerProfile.findFirst({ where: { id: d.sellerId, status: 'APPROVED' } });
  if (!seller) throw notFound('Designer');
  if (d.orderId && !(await prisma.order.findFirst({ where: { id: d.orderId, customerId: req.user!.id, sellerId: d.sellerId } }))) throw badRequest('Order not found.');
  let convo = await prisma.conversation.findFirst({
    where: { customerId: req.user!.id, sellerId: d.sellerId, orderId: d.orderId ?? null, ...(d.orderId ? {} : { productId: d.productId ?? null }) },
  });
  convo ??= await prisma.conversation.create({ data: { customerId: req.user!.id, sellerId: d.sellerId, productId: d.productId, orderId: d.orderId } });
  const first = await prisma.message.create({ data: { conversationId: convo.id, senderId: req.user!.id, body: d.body } });
  await prisma.conversation.update({ where: { id: convo.id }, data: { lastMessageAt: new Date() } });
  await publish(seller.userId, { type: 'message', conversationId: convo.id, messageId: first.id });
  await notify(seller.userId, 'NEW_MESSAGE', 'New message', `${req.user!.name.split(' ')[0]} sent you a message.`, `/seller/messages?c=${convo.id}`);
  res.status(201).json({ conversationId: convo.id });
}));

async function loadConvo(req: Request) {
  const convo = await prisma.conversation.findFirst({ where: { id: String(req.params.id), ...partyFilter(req) }, include: { seller: { select: { userId: true, businessName: true, slug: true } }, customer: { select: { name: true } } } });
  if (!convo) throw notFound('Conversation');
  return convo;
}

router.get('/:id', ah(async (req, res) => {
  const convo = await loadConvo(req);
  const messages = (await prisma.message.findMany({ where: { conversationId: convo.id }, orderBy: { createdAt: 'asc' }, take: 200, select: messageSelect })).map(shape);
  await prisma.message.updateMany({ where: { conversationId: convo.id, senderId: { not: req.user!.id }, readAt: null }, data: { readAt: new Date() } });
  res.json({ conversation: { id: convo.id, seller: { businessName: convo.seller.businessName, slug: convo.seller.slug }, customer: { name: convo.customer.name }, orderId: convo.orderId, productId: convo.productId }, messages });
}));

const sendSchema = z.object({
  body: z.string().trim().max(2000).default(''),
  attachmentFileId: z.uuid().optional(),
}).refine((d) => d.body.length > 0 || d.attachmentFileId, { message: 'Write a message or attach a photo.', path: ['body'] });

router.post('/:id', validate(sendSchema), ah(async (req, res) => {
  const convo = await loadConvo(req);
  const d = req.body as z.infer<typeof sendSchema>;
  if (d.attachmentFileId) {
    // Only your own, unused chat upload can be attached.
    const file = await prisma.fileObject.findFirst({ where: { id: d.attachmentFileId, ownerId: req.user!.id, purpose: 'CHAT', messages: { none: {} } } });
    if (!file) throw badRequest('Attachment not found. Upload it again.');
  }
  const message = shape(await prisma.message.create({ data: { conversationId: convo.id, senderId: req.user!.id, body: d.body, attachmentFileId: d.attachmentFileId }, select: messageSelect }));
  await prisma.conversation.update({ where: { id: convo.id }, data: { lastMessageAt: new Date() } });
  const recipient = req.user!.id === convo.customerId ? convo.seller.userId : convo.customerId;
  const link = recipient === convo.customerId ? `/messages?c=${convo.id}` : `/seller/messages?c=${convo.id}`;
  await notify(recipient, 'NEW_MESSAGE', 'New message', `New message from ${req.user!.id === convo.customerId ? convo.customer.name.split(' ')[0] : convo.seller.businessName}.`, link);
  // Live update for both sides (the sender may have the chat open on another device).
  const ev = { type: 'message' as const, conversationId: convo.id, messageId: message.id };
  await Promise.all([publish(recipient, ev), publish(req.user!.id, ev)]);
  res.status(201).json({ message });
}));
