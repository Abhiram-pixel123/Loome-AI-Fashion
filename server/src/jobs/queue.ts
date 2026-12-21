import { Queue } from 'bullmq';
import { env } from '../config/env.js';
import { createRedis, redisEnabled } from '../lib/redis.js';
import { logger } from '../lib/logger.js';
import { jobEvents } from '../lib/metrics.js';
import { handlers, type JobData, type JobName } from './handlers.js';

export const QUEUE_NAME = 'loome';

/**
 * Background jobs. With Redis, jobs go to a BullMQ queue and a separate worker process runs them
 * (with retries and backoff), so slow work never blocks API requests and can scale on its own.
 * Without Redis (development, tests) the job runs immediately in this process.
 */
export const queue = redisEnabled
  ? new Queue(QUEUE_NAME, {
      connection: createRedis('queue', { forQueue: true }),
      defaultJobOptions: { attempts: 5, backoff: { type: 'exponential', delay: 5_000 }, removeOnComplete: 1000, removeOnFail: 5000 },
    })
  : null;

export async function enqueue<N extends JobName>(name: N, data: JobData<N>) {
  if (queue) {
    await queue.add(name, data);
    return;
  }
  try {
    await (handlers[name] as (d: JobData<N>) => Promise<unknown>)(data);
    jobEvents.inc({ name, outcome: 'completed' });
  } catch (e) {
    jobEvents.inc({ name, outcome: 'failed' });
    logger.error({ err: (e as Error).message, name }, 'inline job failed');
  }
}

export const jobsMode = () => (queue ? `queue (${env.PROCESS_ROLE})` : 'inline');
