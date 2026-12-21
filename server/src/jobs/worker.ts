import { Worker } from 'bullmq';
import { createRedis, redisEnabled } from '../lib/redis.js';
import { logger } from '../lib/logger.js';
import { jobEvents } from '../lib/metrics.js';
import { handlers, SCHEDULES, type JobName } from './handlers.js';
import { QUEUE_NAME, queue } from './queue.js';

/** Starts the job worker and registers recurring jobs. Safe to run on several machines. */
export async function startWorker(concurrency = 10) {
  if (!redisEnabled || !queue) {
    // Development: no Redis, so run the recurring jobs on timers in this single process.
    const timers = SCHEDULES.map((s) => setInterval(() => { (handlers[s.name] as () => Promise<unknown>)().catch((e) => logger.error(e)); }, s.everyMs));
    timers.forEach((t) => t.unref());
    logger.info('jobs: no REDIS_URL, recurring jobs run on in-process timers');
    return { close: async () => timers.forEach(clearInterval) };
  }
  // Upserting schedulers is idempotent, so every worker can do it at start-up.
  for (const s of SCHEDULES) await queue.upsertJobScheduler(s.name, { every: s.everyMs }, { name: s.name });

  const worker = new Worker(
    QUEUE_NAME,
    async (job) => (handlers[job.name as JobName] as (d: unknown) => Promise<unknown>)(job.data),
    { connection: createRedis('worker', { forQueue: true }), concurrency },
  );
  worker.on('completed', (job) => jobEvents.inc({ name: job.name, outcome: 'completed' }));
  worker.on('failed', (job, err) => {
    jobEvents.inc({ name: job?.name ?? 'unknown', outcome: 'failed' });
    logger.warn({ name: job?.name, attempts: job?.attemptsMade, err: err.message }, 'job failed');
  });
  logger.info({ concurrency }, 'jobs: worker started');
  return worker;
}
