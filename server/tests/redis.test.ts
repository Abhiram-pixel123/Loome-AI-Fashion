/**
 * Runs only with a real Redis (TEST_REDIS_URL=redis://localhost:6379/15 npm test).
 * Proves the state that must be shared between API servers really lives in Redis:
 * rate-limit counters, cached responses, and queued jobs picked up by a worker.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';

const url = process.env.TEST_REDIS_URL;
const d = url ? describe : describe.skip;

d('with Redis', () => {
  let mods: {
    redis: import('ioredis').Redis;
    cache: typeof import('../src/lib/cache.js');
    queue: typeof import('../src/jobs/queue.js');
    worker: typeof import('../src/jobs/worker.js');
    email: typeof import('../src/services/email/index.js');
  };
  let w: { close: () => Promise<void> };

  beforeAll(async () => {
    process.env.REDIS_URL = url!;
    const r = await import('../src/lib/redis.js');
    await r.redis!.flushdb();
    mods = {
      redis: r.redis!,
      cache: await import('../src/lib/cache.js'),
      queue: await import('../src/jobs/queue.js'),
      worker: await import('../src/jobs/worker.js'),
      email: await import('../src/services/email/index.js'),
    };
    w = await mods.worker.startWorker(2);
  });

  afterAll(async () => {
    await w?.close();
    await mods?.queue.queue?.close();
    mods?.redis.disconnect();
    await (await import('../src/lib/events.js')).closeEvents();
  });

  it('sends live events through Redis so every API server can deliver them', async () => {
    const events = await import('../src/lib/events.js');
    const { createRedis } = await import('../src/lib/redis.js');
    // A separate connection stands in for another API server listening on the channel.
    const other = createRedis('test-other-server');
    const seen = new Promise<string>((resolve) => other.on('message', (_c, raw) => resolve(raw)));
    await other.subscribe('loome:events');
    const got = new Promise((resolve) => events.subscribe('user-1', resolve));
    await new Promise((r) => setTimeout(r, 100)); // let this process's subscriber connect
    await events.publish('user-1', { type: 'message', conversationId: 'c1', messageId: 'm1' });
    expect(JSON.parse(await seen)).toMatchObject({ userId: 'user-1', event: { type: 'message' } });
    expect(await got).toMatchObject({ conversationId: 'c1' });
    other.disconnect();
  });

  it('two separate API instances share one cache', async () => {
    const express = (await import('express')).default;
    const request = (await import('supertest')).default;
    let calls = 0;
    const make = () => { const a = express(); a.get('/x', mods.cache.cacheGet('shared', 60), (_q, s) => { calls++; s.json({ n: 1 }); }); return a; };
    const serverA = make(); const serverB = make();
    expect((await request(serverA).get('/x')).headers['x-cache']).toBe('MISS');
    await new Promise((r) => setTimeout(r, 50));
    expect((await request(serverB).get('/x')).headers['x-cache']).toBe('HIT');
    expect(calls).toBe(1);
    expect(await mods.redis.keys('cache:shared:*')).toHaveLength(1);
  });

  it('two separate API instances share rate-limit counters', async () => {
    const express = (await import('express')).default;
    const request = (await import('supertest')).default;
    const { rateLimit } = await import('express-rate-limit');
    const { RedisStore } = await import('rate-limit-redis');
    const make = () => {
      const a = express();
      a.use(rateLimit({ windowMs: 60_000, limit: 3, store: new RedisStore({ prefix: 'rl:test:', sendCommand: (c: string, ...args: string[]) => mods.redis.call(c, ...args) as never }) }));
      a.get('/', (_q, s) => { s.send('ok'); });
      return a;
    };
    const a = make(); const b = make();
    const codes = [await request(a).get('/'), await request(b).get('/'), await request(a).get('/'), await request(b).get('/')].map((r) => r.status);
    expect(codes).toEqual([200, 200, 200, 429]);
  });

  it('queued emails are delivered by the worker', async () => {
    const before = mods.email.consoleEmail.outbox.length;
    await mods.email.email.send({ to: 'queue-test@example.com', subject: 'Queued', text: 'hello from the queue' });
    for (let i = 0; i < 50 && mods.email.consoleEmail.outbox.length === before; i++) await new Promise((r) => setTimeout(r, 100));
    expect(mods.email.consoleEmail.outbox.at(-1)?.to).toBe('queue-test@example.com');
  });

  it('registers the recurring jobs once, however many workers start', async () => {
    const extra = await mods.worker.startWorker(1);
    const schedulers = await mods.queue.queue!.getJobSchedulers();
    expect(schedulers.map((s) => s.key ?? s.name).sort()).toEqual(['payments.expireUnpaid', 'settlements.sweep']);
    await extra.close();
  });
});
