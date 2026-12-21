import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import { RedisStore, type RedisReply } from 'rate-limit-redis';
import { redis } from '../lib/redis.js';

// With Redis, limits are shared by every API server; otherwise each process counts on its own.
const store = (bucket: string) =>
  redis
    ? new RedisStore({ prefix: `rl:${bucket}:`, sendCommand: (command: string, ...args: string[]) => redis!.call(command, ...args) as Promise<RedisReply> })
    : undefined;

const skip = () => env.NODE_ENV === 'test';

// Rate-limit hits are recorded to the audit log so admins can monitor them.
const onLimit = (bucket: string) => (req: import('express').Request) => {
  prisma.auditLog
    .create({ data: { action: 'RATE_LIMITED', entityType: 'rate_limit', entityId: bucket, ip: req.ip, metadata: { path: req.path } } })
    .catch((e) => logger.error(e));
};

export const apiLimiter = rateLimit({
  store: store('api'), passOnStoreError: true,
  windowMs: 60_000, limit: env.RATE_LIMIT_API_PER_MIN, standardHeaders: 'draft-8', legacyHeaders: false, skip,
  handler: (req, res, _next, opts) => { onLimit('api')(req); res.status(opts.statusCode).json({ error: { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down.' } }); },
});

export const authLimiter = rateLimit({
  store: store('auth'), passOnStoreError: true,
  windowMs: 15 * 60_000, limit: env.RATE_LIMIT_AUTH_PER_15MIN, standardHeaders: 'draft-8', legacyHeaders: false, skip,
  handler: (req, res, _next, opts) => { onLimit('auth')(req); res.status(opts.statusCode).json({ error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please wait a few minutes and try again.' } }); },
});

export const aiLimiter = rateLimit({
  store: store('ai'), passOnStoreError: true,
  windowMs: 60_000, limit: env.RATE_LIMIT_AI_PER_MIN, standardHeaders: 'draft-8', legacyHeaders: false, skip,
  handler: (req, res, _next, opts) => { onLimit('ai')(req); res.status(opts.statusCode).json({ error: { code: 'RATE_LIMITED', message: 'The assistant is busy. Try again in a minute.' } }); },
});
