import client from 'prom-client';
import type { NextFunction, Request, Response } from 'express';

/** Prometheus metrics, exposed at GET /metrics (token-protected). Each process keeps its own. */
export const registry = new client.Registry();
registry.setDefaultLabels({ service: 'loome', role: process.env.PROCESS_ROLE ?? 'all' });
client.collectDefaultMetrics({ register: registry });

export const httpDuration = new client.Histogram({
  name: 'loome_http_request_duration_seconds',
  help: 'HTTP request duration by route and status',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [registry],
});
export const cacheEvents = new client.Counter({
  name: 'loome_cache_events_total', help: 'Response cache hits and misses', labelNames: ['ns', 'result'], registers: [registry],
});
export const jobEvents = new client.Counter({
  name: 'loome_jobs_total', help: 'Background jobs by name and outcome', labelNames: ['name', 'outcome'], registers: [registry],
});

/** Open live-update streams on this process (set by modules/events.ts). */
export const liveStreams = new client.Gauge({ name: 'loome_live_streams', help: 'Open server-sent event streams', registers: [registry] });

/** Records request timings, labelled by the matched route pattern (not the raw URL) to keep label counts small. */
export function httpMetrics(req: Request, res: Response, next: NextFunction) {
  if (req.path === '/api/events') return next(); // long-lived stream; counted by liveStreams instead
  const end = httpDuration.startTimer();
  res.on('finish', () => {
    const route = req.route?.path ? `${req.baseUrl}${req.route.path}` : req.baseUrl || 'unmatched';
    end({ method: req.method, route, status: String(res.statusCode) });
  });
  next();
}
