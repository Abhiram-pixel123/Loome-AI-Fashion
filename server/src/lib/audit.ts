import type { Prisma } from '@prisma/client';
import { prisma } from './prisma.js';

export async function audit(
  actorId: string | null | undefined,
  action: string,
  entityType: string,
  entityId?: string | null,
  metadata: Prisma.InputJsonValue = {},
  ip?: string,
) {
  await prisma.auditLog.create({
    data: { actorId: actorId ?? null, action, entityType, entityId: entityId ?? null, metadata, ip },
  });
}
