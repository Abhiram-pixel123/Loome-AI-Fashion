import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import type { Response } from 'express';
import { subscribe } from '../lib/events.js';
import { liveStreams } from '../lib/metrics.js';

const open = new Set<Response>();

/** Ends every stream on shutdown; browsers reconnect to another server. */
export function endAllStreams() { for (const r of open) r.end(); }

export const router = Router();

/** Long-lived streams are closed after this so a revoked or expired session cannot keep listening. */
const MAX_STREAM_MS = 10 * 60_000;
const HEARTBEAT_MS = 25_000;

/** Server-sent events for the signed-in user. The browser reconnects on its own after a close. */
router.get('/', requireAuth, (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // nginx: do not buffer this response
  });
  open.add(res); liveStreams.inc();
  res.write('retry: 3000\n\n');
  res.write(`event: ready\ndata: {}\n\n`);
  const off = subscribe(req.user!.id, (e) => { res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`); });
  const beat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
  const end = setTimeout(() => res.end(), MAX_STREAM_MS);
  req.on('close', () => { open.delete(res); liveStreams.dec(); off(); clearInterval(beat); clearTimeout(end); });
});
