import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { FilePurpose } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { ah } from '../lib/http.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { sniffType, storage } from '../services/storage/index.js';
import { audit } from '../lib/audit.js';

export const router = Router();
router.use(requireAuth);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 } });

const IMAGES = ['image/jpeg', 'image/png', 'image/webp'];
const RULES: Record<FilePurpose, { types: string[]; private: boolean; sellerOnly: boolean }> = {
  PRODUCT_IMAGE: { types: IMAGES, private: false, sellerOnly: true },
  PORTFOLIO: { types: IMAGES, private: false, sellerOnly: true },
  PROFILE: { types: IMAGES, private: false, sellerOnly: false },
  KYC: { types: [...IMAGES, 'application/pdf'], private: true, sellerOnly: true },
  ASSET_3D: { types: ['model/gltf-binary'], private: false, sellerOnly: true },
  REVIEW: { types: IMAGES, private: false, sellerOnly: false },
  CHAT: { types: [...IMAGES, 'application/pdf'], private: true, sellerOnly: false },
  EVIDENCE: { types: [...IMAGES, 'application/pdf'], private: true, sellerOnly: false },
};

router.post('/', upload.single('file'), ah(async (req, res) => {
  const purpose = z.enum(Object.keys(RULES) as [FilePurpose, ...FilePurpose[]]).parse(req.query.purpose);
  const rule = RULES[purpose];
  if (rule.sellerOnly && req.user!.role !== 'SELLER') throw forbidden();
  if (!req.file) throw badRequest('Choose a file to upload.');
  const sniffed = sniffType(req.file.buffer);
  if (!sniffed || !rule.types.includes(sniffed.mime)) throw badRequest(`Unsupported file type. Allowed: ${rule.types.join(', ')}`);
  const key = await storage.put(req.file.buffer, sniffed.ext, rule.private ? 'PRIVATE' : 'PUBLIC', purpose.toLowerCase());
  const file = await prisma.fileObject.create({
    data: {
      ownerId: req.user!.id, storageKey: key, purpose, visibility: rule.private ? 'PRIVATE' : 'PUBLIC',
      mimeType: sniffed.mime, sizeBytes: req.file.size, originalName: req.file.originalname.replace(/[^\w.\- ]/g, '').slice(0, 120),
    },
  });
  res.status(201).json({ id: file.id, url: rule.private ? `/api/uploads/${file.id}` : storage.publicUrl(key), visibility: file.visibility });
}));

/** True when the file is attached to a chat message in a conversation this user is part of. */
async function inUsersConversation(fileId: string, userId: string) {
  const n = await prisma.message.count({
    where: { attachmentFileId: fileId, conversation: { OR: [{ customerId: userId }, { seller: { userId } }] } },
  });
  return n > 0;
}

/**
 * Private files are streamed only to their owner, an admin (KYC access is audited),
 * or, for chat photos, the other person in that conversation.
 */
router.get('/:id', ah(async (req, res) => {
  const file = await prisma.fileObject.findUnique({ where: { id: String(req.params.id) } });
  if (!file) throw notFound('File');
  const allowed = file.ownerId === req.user!.id || req.user!.role === 'ADMIN' || (file.purpose === 'CHAT' && (await inUsersConversation(file.id, req.user!.id)));
  if (!allowed) throw notFound('File');
  if (req.user!.role === 'ADMIN' && file.ownerId !== req.user!.id) {
    await audit(req.user!.id, file.purpose === 'KYC' ? 'KYC_FILE_ACCESSED' : 'PRIVATE_FILE_ACCESSED', 'file', file.id, { purpose: file.purpose }, req.ip);
  }
  const buf = await storage.read(file.storageKey);
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', `inline; filename="${file.originalName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(buf);
}));
