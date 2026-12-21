import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { redis } from './redis.js';
import { cacheEvents } from './metrics.js';

/**
 * Response cache for public, user-independent GET endpoints (catalog, designers).
 * Keys include a namespace version; bumping the version invalidates every entry at once,
 * on every server, without scanning keys. Redis when configured, else a small in-process map.
 */
const local = new Map<string, { exp: number; body: string }>();
const localVersions = new Map<string, number>();
const LOCAL_MAX = 500;

async function version(ns: string) {
  if (redis) return Number((await redis.get(`cachever:${ns}`)) ?? 0);
  return localVersions.get(ns) ?? 0;
}

export async function bumpCache(ns: string) {
  if (redis) await redis.incr(`cachever:${ns}`);
  else { localVersions.set(ns, (localVersions.get(ns) ?? 0) + 1); local.clear(); }
}

async function get(key: string) {
  if (redis) return redis.get(key);
  const hit = local.get(key);
  if (!hit || hit.exp < Date.now()) { local.delete(key); return null; }
  return hit.body;
}

async function set(key: string, body: string, ttl: number) {
  if (redis) { await redis.set(key, body, 'EX', ttl); return; }
  if (local.size >= LOCAL_MAX) local.delete(local.keys().next().value!);
  local.set(key, { exp: Date.now() + ttl * 1000, body });
}

/** Caches successful JSON GET responses of the routes it wraps. */
export function cacheGet(ns: string, ttl = env.CACHE_TTL_SECONDS) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' || ttl <= 0) return next();
    try {
      const key = `cache:${ns}:${await version(ns)}:${req.originalUrl}`;
      const hit = await get(key);
      if (hit) {
        cacheEvents.inc({ ns, result: 'hit' });
        res.setHeader('X-Cache', 'HIT');
        res.type('application/json').send(hit);
        return;
      }
      cacheEvents.inc({ ns, result: 'miss' });
      res.setHeader('X-Cache', 'MISS');
      const json = res.json.bind(res);
      res.json = (body: unknown) => {
        if (res.statusCode === 200) set(key, JSON.stringify(body), ttl).catch(() => undefined);
        return json(body);
      };
    } catch {
      // Cache trouble must never break the request.
    }
    next();
  };
}

/** After a successful write to these areas, catalog data (stock, ratings, capacity, listings) may have changed. */
export function invalidateOnWrite(ns: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET') res.on('finish', () => { if (res.statusCode < 400) bumpCache(ns).catch(() => undefined); });
    next();
  };
}
