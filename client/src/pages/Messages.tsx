import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Send, Check, CheckCheck } from 'lucide-react';
import clsx from 'clsx';
import { api } from '../lib/api';
import { dateTime, relative } from '../lib/format';
import { useAuth } from '../auth/AuthContext';
import { useSeo } from '../hooks/useSeo';
import { EmptyState, PageLoader } from '../components/ui/States';
import { Avatar } from '../components/ProductImage';
import { useToast } from '../components/ui/Toast';

interface Convo { id: string; unread: number; lastMessageAt: string; customer: { name: string }; seller: { businessName: string; slug: string; avatarUrl: string | null }; order: { id: string; orderNumber: string } | null; product: { title: string; slug: string } | null; messages: { body: string }[] }
interface Thread { conversation: { id: string; seller: { businessName: string; slug: string }; customer: { name: string }; orderId: string | null }; messages: { id: string; senderId: string; body: string; readAt: string | null; createdAt: string }[] }

/** Shared inbox for customers and sellers; the API only returns conversations the user is part of. */
export default function Messages() {
  useSeo('Messages');
  const { user } = useAuth();
  const [sp, setSp] = useSearchParams();
  const active = sp.get('c');
  const qc = useQueryClient();
  const toast = useToast();
  const list = useQuery({ queryKey: ['convos'], queryFn: () => api.get<{ conversations: Convo[] }>('/messages'), refetchInterval: 15_000 });
  const thread = useQuery({ queryKey: ['convo', active], queryFn: () => api.get<Thread>(`/messages/${active}`), enabled: !!active, refetchInterval: 8_000 });
  const [body, setBody] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const seller = user?.role === 'SELLER';
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); qc.invalidateQueries({ queryKey: ['convos'] }); }, [thread.data?.messages.length, qc]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    try { await api.post(`/messages/${active}`, { body }); setBody(''); thread.refetch(); list.refetch(); } catch (err) { toast.error(err); }
  };

  return (
    <div className={seller ? '' : 'mx-auto max-w-6xl px-4 py-10 sm:px-6'}>
      <h1 className="text-3xl">Messages</h1>
      <div className="mt-6 grid h-[70vh] overflow-hidden rounded-3xl border border-line bg-white/60 md:grid-cols-[300px_1fr]">
        <ul className={clsx('overflow-y-auto border-r border-line', active && 'hidden md:block')}>
          {list.isLoading && <PageLoader />}
          {list.data?.conversations.length === 0 && <li className="p-6 text-sm text-muted">No conversations yet.{!seller && <> Message a designer from any product page.</>}</li>}
          {list.data?.conversations.map((c) => (
            <li key={c.id}>
              <button onClick={() => setSp({ c: c.id })} className={clsx('flex w-full gap-3 border-b border-line/60 p-4 text-left transition hover:bg-paper-2', active === c.id && 'bg-paper-2')}>
                <Avatar url={seller ? null : c.seller.avatarUrl} name={seller ? c.customer.name : c.seller.businessName} className="h-9 w-9 text-sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2"><p className="truncate text-sm font-medium">{seller ? c.customer.name : c.seller.businessName}</p><span className="shrink-0 text-[10px] text-muted">{relative(c.lastMessageAt)}</span></div>
                  <p className="truncate text-xs text-muted">{c.order ? `Order ${c.order.orderNumber}` : c.product?.title ?? 'General'}</p>
                  <p className="truncate text-xs text-ink-2">{c.messages[0]?.body}</p>
                </div>
                {c.unread > 0 && <span className="mt-1 h-5 min-w-5 rounded-full bg-oxblood px-1.5 text-center text-[10px] leading-5 text-white">{c.unread}</span>}
              </button>
            </li>
          ))}
        </ul>
        <section className={clsx('flex min-h-0 flex-col', !active && 'hidden md:flex')}>
          {!active ? <div className="m-auto p-6"><EmptyState title="Select a conversation" /></div> : thread.isLoading ? <PageLoader /> : thread.data && (
            <>
              <header className="flex items-center gap-3 border-b border-line px-5 py-3">
                <button className="text-sm md:hidden" onClick={() => setSp({})}>←</button>
                <p className="font-medium">{seller ? thread.data.conversation.customer.name : <Link to={`/designers/${thread.data.conversation.seller.slug}`} className="hover:underline">{thread.data.conversation.seller.businessName}</Link>}</p>
                {thread.data.conversation.orderId && <Link to={`${seller ? '/seller' : ''}/orders/${thread.data.conversation.orderId}`} className="ml-auto text-xs text-muted underline">View order</Link>}
              </header>
              <div className="flex-1 space-y-3 overflow-y-auto p-5" aria-live="polite">
                {thread.data.messages.map((m) => {
                  const mine = m.senderId === user?.id;
                  return (
                    <div key={m.id} className={clsx('max-w-[75%]', mine ? 'ml-auto text-right' : '')}>
                      <p className={clsx('inline-block rounded-2xl px-4 py-2.5 text-left text-sm', mine ? 'rounded-br-md bg-ink text-paper' : 'rounded-bl-md bg-paper-2 text-ink')}>{m.body}</p>
                      <p className="mt-1 flex items-center justify-end gap-1 text-[10px] text-muted">{dateTime(m.createdAt)}{mine && (m.readAt ? <CheckCheck className="h-3 w-3 text-sage" aria-label="Read" /> : <Check className="h-3 w-3" aria-label="Sent" />)}</p>
                    </div>
                  );
                })}
                <div ref={end} />
              </div>
              <form onSubmit={send} className="flex gap-2 border-t border-line p-3">
                <label htmlFor="msg" className="sr-only">Message</label>
                <input id="msg" value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} className="input rounded-full" placeholder="Write a message" />
                <button className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-paper disabled:opacity-40" disabled={!body.trim()} aria-label="Send"><Send className="h-4 w-4" /></button>
              </form>
              <p className="px-4 pb-2 text-[10px] text-muted">Attachments are planned. Please don't share payment details in chat.</p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
