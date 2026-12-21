/** Scaling building blocks that work without Redis: probes, request IDs, metrics, cache, jobs. */
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { app } from './helpers.js';
import { cacheGet, bumpCache } from '../src/lib/cache.js';
import { handlers } from '../src/jobs/handlers.js';
import { prisma } from '../src/lib/prisma.js';

describe('operations endpoints', () => {
  it('reports liveness and readiness', async () => {
    expect((await request(app).get('/api/live')).body).toEqual({ ok: true });
    const ready = await request(app).get('/api/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.checks).toEqual({ db: 'up', redis: 'not configured' });
  });

  it('returns a request id, reusing the caller’s when given', async () => {
    const res = await request(app).get('/api/live').set('X-Request-Id', 'lb-123');
    expect(res.headers['x-request-id']).toBe('lb-123');
    expect((await request(app).get('/api/live')).headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('hides metrics without the token and serves Prometheus text with it', async () => {
    expect((await request(app).get('/metrics')).status).toBe(404);
    expect((await request(app).get('/metrics').set('Authorization', 'Bearer wrong')).status).toBe(404);
    await request(app).get('/api/categories');
    const res = await request(app).get('/metrics').set('Authorization', 'Bearer test-metrics-token');
    expect(res.status).toBe(200);
    expect(res.text).toContain('loome_http_request_duration_seconds');
    expect(res.text).toMatch(/route="\/api\/categories"/);
  });
});

describe('response cache', () => {
  const build = () => {
    let calls = 0;
    const a = express();
    a.get('/thing', cacheGet('unit', 60), (_req, res) => { calls++; res.json({ calls }); });
    a.get('/broken', cacheGet('unit', 60), (_req, res) => { calls++; res.status(500).json({ calls }); });
    return { a, calls: () => calls };
  };

  it('serves repeat requests from cache until the namespace is bumped', async () => {
    const { a, calls } = build();
    const first = await request(a).get('/thing');
    expect(first.headers['x-cache']).toBe('MISS');
    const second = await request(a).get('/thing');
    expect(second.headers['x-cache']).toBe('HIT');
    expect(second.body).toEqual(first.body);
    expect(calls()).toBe(1);
    await bumpCache('unit');
    expect((await request(a).get('/thing')).headers['x-cache']).toBe('MISS');
    expect(calls()).toBe(2);
  });

  it('never caches errors', async () => {
    const { a, calls } = build();
    await request(a).get('/broken');
    await request(a).get('/broken');
    expect(calls()).toBe(2);
  });
});

describe('background jobs', () => {
  it('expires unpaid checkouts older than the limit and cancels their orders', async () => {
    const customer = await prisma.user.findFirstOrThrow({ where: { email: 'aditya@example.com' } });
    const old = new Date(Date.now() - 2 * 60 * 60_000);
    const payment = await prisma.payment.create({
      data: { userId: customer.id, amount: 1000, provider: 'mock', providerOrderId: `stale_${Date.now()}`, idempotencyKey: `stale_${Date.now()}`, status: 'CREATED', createdAt: old },
    });
    const r = await handlers['payments.expireUnpaid']();
    expect(r.expired).toBeGreaterThanOrEqual(1);
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe('FAILED');
  });

  it('marks settlements eligible once their date has passed', async () => {
    const s = await prisma.sellerSettlement.findFirstOrThrow({ where: { status: { in: ['PENDING', 'ELIGIBLE'] } } });
    await prisma.sellerSettlement.update({ where: { id: s.id }, data: { status: 'PENDING', eligibleAt: new Date(Date.now() - 1000) } });
    const r = await handlers['settlements.sweep']();
    expect(r.eligible).toBeGreaterThanOrEqual(1);
    expect((await prisma.sellerSettlement.findUniqueOrThrow({ where: { id: s.id } })).status).toBe('ELIGIBLE');
  });
});
