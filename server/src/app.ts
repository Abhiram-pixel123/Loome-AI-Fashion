import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import path from 'node:path';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/prisma.js';
import { storage, mimeForKey } from './services/storage/index.js';
import { randomUUID } from 'node:crypto';
import { redis } from './lib/redis.js';
import { httpMetrics, registry } from './lib/metrics.js';
import { invalidateOnWrite } from './lib/cache.js';
import { safeEqual } from './lib/crypto.js';
import { loadUser } from './middleware/auth.js';
import { csrf } from './middleware/csrf.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { router as auth } from './modules/auth.js';
import { router as catalog } from './modules/catalog.js';
import { router as customer } from './modules/customer.js';
import { router as orders } from './modules/orders.js';
import { router as payments, webhookRouter } from './modules/payments.js';
import { router as messages } from './modules/messages.js';
import { router as events } from './modules/events.js';
import { router as seller } from './modules/seller.js';
import { router as admin } from './modules/admin.js';
import { router as uploads } from './modules/uploads.js';
import { router as ai } from './modules/ai.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
  // Request IDs: reuse the load balancer's X-Request-Id or create one, return it, and log it with every line.
  app.use((req, res, next) => {
    const id = (req.headers['x-request-id'] as string | undefined)?.slice(0, 100) || randomUUID();
    req.headers['x-request-id'] = id;
    res.setHeader('X-Request-Id', id);
    next();
  });
  app.use(httpMetrics);
  if (env.NODE_ENV !== 'test') {
    app.use(pinoHttp({
      logger,
      genReqId: (req) => req.headers['x-request-id'] as string,
      autoLogging: { ignore: (req) => ['/api/health', '/api/live', '/api/ready', '/metrics'].includes(req.url ?? '') },
    }));
  }

  // Liveness: the process is up. Readiness: it can reach its dependencies (load balancers route on this).
  app.get('/api/live', (_req, res) => { res.json({ ok: true }); });
  app.get('/api/ready', async (_req, res) => {
    const checks: Record<string, 'up' | 'down' | 'not configured'> = { db: 'down', redis: redis ? 'down' : 'not configured' };
    try { await prisma.$queryRaw`SELECT 1`; checks.db = 'up'; } catch { /* reported below */ }
    if (redis) { try { await redis.ping(); checks.redis = 'up'; } catch { /* reported below */ } }
    const ok = !Object.values(checks).includes('down');
    res.status(ok ? 200 : 503).json({ ok, checks });
  });

  // Prometheus metrics for this process, protected by a bearer token.
  app.get('/metrics', async (req, res) => {
    const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
    if (!env.METRICS_TOKEN || !safeEqual(token, env.METRICS_TOKEN)) { res.status(404).end(); return; }
    res.setHeader('Content-Type', registry.contentType);
    res.send(await registry.metrics());
  });

  // Webhook needs the raw body, so it is mounted before the JSON parser and CSRF.
  app.use('/api/payments/webhook', webhookRouter);

  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());

  // Public uploaded files only (private files are never served statically).
  if (env.STORAGE_DRIVER === 'local') {
    app.use('/files', express.static(path.resolve(env.STORAGE_LOCAL_DIR, 'public'), { maxAge: '7d', index: false, dotfiles: 'deny' }));
  } else {
    // Cloud storage: only keys under public/ can be read here.
    app.get('/files/*key', async (req, res) => {
      const rel = ([] as string[]).concat((req.params as { key: string | string[] }).key).join('/');
      try {
        const buf = await storage.read(`public/${rel}`);
        res.setHeader('Content-Type', mimeForKey(rel));
        res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.send(buf);
      } catch {
        res.status(404).end();
      }
    });
  }

  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ ok: true, db: 'up' });
    } catch {
      res.status(503).json({ ok: false, db: 'down' });
    }
  });

  app.use('/api', apiLimiter, csrf, loadUser);
  app.use('/api/auth', auth);
  app.use('/api', catalog); // /categories /products /designers /fabrics
  app.use('/api/me', customer); // profile, addresses, measurements, favorites, cart, quotes, notifications
  // Writes here can change listings, stock, ratings or capacity, so they refresh the catalog cache.
  app.use('/api/orders', invalidateOnWrite('catalog'), orders);
  app.use('/api/payments', invalidateOnWrite('catalog'), payments);
  app.use('/api/messages', messages);
  app.use('/api/events', events);
  app.use('/api/seller', invalidateOnWrite('catalog'), seller);
  app.use('/api/admin', invalidateOnWrite('catalog'), admin);
  app.use('/api/uploads', uploads);
  app.use('/api/ai', ai);

  app.use('/api', notFoundHandler);
  app.use(errorHandler);
  return app;
}
