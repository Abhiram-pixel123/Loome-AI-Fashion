import { EventEmitter } from 'node:events';
import type { Redis } from 'ioredis';
import { createRedis, redisEnabled } from './redis.js';
import { logger } from './logger.js';

/**
 * Live events for signed-in users (new chat message, new notification).
 *
 * Every API process keeps the open browser streams of its own users. A process
 * that creates an event publishes it on one Redis channel; every process receives
 * it and forwards it to the matching local streams. Without Redis (one process,
 * tests) an in-process emitter does the same job.
 *
 * Events are hints to refresh, never the source of truth: clients refetch from
 * the API, which applies the normal access checks.
 */
export type LiveEvent =
  | { type: 'notification'; title: string; body: string; link?: string | null }
  | { type: 'message'; conversationId: string; messageId: string };

const CHANNEL = 'loome:events';
const local = new EventEmitter();
local.setMaxListeners(0);

let pub: Redis | null = null;
let sub: Redis | null = null;

function ensureRedis() {
  if (!redisEnabled || sub) return;
  pub = createRedis('events-pub');
  sub = createRedis('events-sub');
  sub.subscribe(CHANNEL).catch((e) => logger.warn({ err: (e as Error).message }, 'events subscribe failed'));
  sub.on('message', (_ch, raw) => {
    try {
      const { userId, event } = JSON.parse(raw) as { userId: string; event: LiveEvent };
      local.emit(userId, event);
    } catch { /* ignore malformed */ }
  });
}

export async function publish(userId: string, event: LiveEvent) {
  ensureRedis();
  if (pub) {
    try { await pub.publish(CHANNEL, JSON.stringify({ userId, event })); return; }
    catch (e) { logger.warn({ err: (e as Error).message }, 'events publish failed'); }
  }
  local.emit(userId, event);
}

/** Listens for one user's events on this process. Returns an unsubscribe function. */
export function subscribe(userId: string, fn: (e: LiveEvent) => void) {
  ensureRedis();
  local.on(userId, fn);
  return () => { local.off(userId, fn); };
}

export const liveConnections = () => local.eventNames().reduce((n, k) => n + local.listenerCount(k), 0);

export async function closeEvents() {
  await Promise.allSettled([pub?.quit(), sub?.quit()]);
  pub = sub = null;
}
