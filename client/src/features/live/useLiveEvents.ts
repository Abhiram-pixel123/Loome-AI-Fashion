import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { refresh } from '../../lib/api';

/** Live = connected to the server's event stream; polling then slows down to a safety net. */
let live = false;
const listeners = new Set<(v: boolean) => void>();
const setLive = (v: boolean) => { live = v; listeners.forEach((l) => l(v)); };
export function useIsLive() {
  const [v, setV] = useState(live);
  useEffect(() => { listeners.add(setV); return () => { listeners.delete(setV); }; }, []);
  return v;
}

/**
 * Opens one server-sent event stream for the signed-in user. Events only say
 * "something changed"; the affected queries are refetched through the normal API.
 */
export function useLiveEvents(userId: string | null | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!userId || typeof EventSource === 'undefined') return;
    let es: EventSource | null = null;
    let stopped = false;
    let retry = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      if (stopped) return;
      es = new EventSource('/api/events', { withCredentials: true });
      es.addEventListener('ready', () => { retry = 0; setLive(true); });
      es.addEventListener('message', (e) => {
        const { conversationId } = JSON.parse((e as MessageEvent).data) as { conversationId: string };
        qc.invalidateQueries({ queryKey: ['convos'] });
        qc.invalidateQueries({ queryKey: ['convo', conversationId] });
      });
      es.addEventListener('notification', () => { qc.invalidateQueries({ queryKey: ['notifications'] }); });
      es.onerror = () => {
        setLive(false);
        // CONNECTING: the browser retries by itself. CLOSED: usually an expired session (401),
        // so refresh it and reconnect with a growing delay.
        if (es?.readyState !== EventSource.CLOSED) return;
        es = null;
        const delay = Math.min(30_000, 1000 * 2 ** retry++);
        timer = setTimeout(async () => { await refresh(); connect(); }, delay);
      };
    };
    connect();
    return () => { stopped = true; clearTimeout(timer); es?.close(); setLive(false); };
  }, [userId, qc]);
}
