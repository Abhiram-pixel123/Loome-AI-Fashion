import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from './logger.js';

/**
 * Shared Redis connections. When REDIS_URL is empty (local development, tests)
 * everything falls back to in-process behaviour, which is only correct for one process.
 */
export const redisEnabled = !!env.REDIS_URL;

export function createRedis(name: string, opts: { forQueue?: boolean } = {}) {
  const client = new Redis(env.REDIS_URL, {
    connectionName: `loome:${name}`,
    // BullMQ requires this to be null on its connections.
    maxRetriesPerRequest: opts.forQueue ? null : 2,
    enableOfflineQueue: true,
    lazyConnect: false,
  });
  client.on('error', (e) => logger.warn({ err: e.message, name }, 'redis error'));
  return client;
}

/** General-purpose connection (rate limits, cache). */
export const redis = redisEnabled ? createRedis('main') : null;
