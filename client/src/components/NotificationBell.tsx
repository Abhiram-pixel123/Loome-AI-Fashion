import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Bell } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { relative } from '../lib/format';
import { useIsLive } from '../features/live/useLiveEvents';

interface N { id: string; title: string; body: string; link: string | null; readAt: string | null; createdAt: string }

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const isLive = useIsLive();
  const { data } = useQuery({ queryKey: ['notifications'], queryFn: () => api.get<{ items: N[]; unread: number }>('/me/notifications'), refetchInterval: isLive ? 120_000 : 30_000 });
  const readAll = useMutation({ mutationFn: () => api.post('/me/notifications/read-all'), onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }) });
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => { setOpen(!open); if (!open && data?.unread) readAll.mutate(); }} className="relative rounded-full p-2 text-ink-2 hover:bg-ink/5" aria-label={`Notifications${data?.unread ? `, ${data.unread} unread` : ''}`} aria-expanded={open}>
        <Bell className="h-[18px] w-[18px]" />
        {!!data?.unread && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-oxblood px-1 text-[9px] font-semibold text-white">{data.unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-2xl border border-line bg-paper shadow-lift animate-fade-up">
          <p className="border-b border-line px-4 py-3 text-sm font-medium">Notifications</p>
          <div className="max-h-96 overflow-y-auto">
            {!data?.items.length && <p className="px-4 py-8 text-center text-sm text-muted">You are all caught up.</p>}
            {data?.items.map((n) => (
              <Link key={n.id} to={n.link ?? '#'} onClick={() => setOpen(false)} className="block border-b border-line/60 px-4 py-3 hover:bg-paper-2">
                <p className="text-sm font-medium">{n.title}</p>
                <p className="text-xs text-ink-2">{n.body}</p>
                <p className="mt-0.5 text-[11px] text-muted">{relative(n.createdAt)}</p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
