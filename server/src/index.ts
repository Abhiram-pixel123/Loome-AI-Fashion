import type { Server } from 'node:http';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/prisma.js';
import { redis } from './lib/redis.js';
import { queue, jobsMode } from './jobs/queue.js';
import { startWorker } from './jobs/worker.js';
import { closeEvents } from './lib/events.js';
import { endAllStreams } from './modules/events.js';

/**
 * PROCESS_ROLE decides what this process does:
 *   api    - serve HTTP only (run as many copies as you need behind a load balancer)
 *   worker - run background jobs only
 *   all    - both (single-process development)
 */
let server: Server | undefined;
let worker: { close: () => Promise<void> } | undefined;

if (env.PROCESS_ROLE !== 'worker') {
  server = createApp().listen(env.PORT, () => logger.info({ role: env.PROCESS_ROLE, jobs: jobsMode() }, `LOOME API listening on http://localhost:${env.PORT}`));
  // Keep-alive longer than typical load balancer idle timeouts to avoid dropped connections.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
}
if (env.PROCESS_ROLE !== 'api') worker = await startWorker();

let stopping = false;
const shutdown = async (signal: string) => {
  if (stopping) return;
  stopping = true;
  logger.info({ signal }, 'shutting down');
  // Stop taking new requests, let in-flight ones finish (up to 20 s), then close connections.
  const force = setTimeout(() => process.exit(1), 20_000);
  force.unref();
  const closed = new Promise<void>((r) => (server ? server.close(() => r()) : r()));
  endAllStreams(); // live streams never finish on their own
  // Their keep-alive sockets turn idle only after server.close() ran its own idle sweep, so sweep again.
  setTimeout(() => server?.closeIdleConnections(), 100).unref();
  await closed;
  await closeEvents();
  await worker?.close();
  await queue?.close();
  redis?.disconnect();
  await prisma.$disconnect();
  process.exit(0);
};
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
