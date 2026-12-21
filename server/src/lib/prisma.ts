import { PrismaClient } from '@prisma/client';

/**
 * One client per process. With many API servers, keep (servers x pool size) below the database's
 * connection limit, or put PgBouncer in front: DATABASE_POOL_SIZE sets Prisma's connection_limit.
 */
function databaseUrl() {
  const url = process.env.DATABASE_URL;
  const pool = process.env.DATABASE_POOL_SIZE;
  if (!url || !pool || url.includes('connection_limit=')) return undefined;
  return `${url}${url.includes('?') ? '&' : '?'}connection_limit=${Number(pool)}`;
}

const url = databaseUrl();
export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  ...(url ? { datasources: { db: { url } } } : {}),
});
