import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Sparkles, Send, X } from 'lucide-react';
import { api } from '../lib/api';
import { money } from '../lib/format';
import type { ProductCard } from '../types';
import { ProductImage } from './ProductImage';
import { Spinner } from './ui/States';

interface Reply {
  reply: string; provider: string; label: string;
  products: ProductCard[];
  designers: { id: string; businessName: string; slug: string; city: string; isVerified: boolean }[];
}
type Msg = { role: 'user'; text: string } | { role: 'assistant'; text: string; data?: Reply; error?: boolean };

const SUGGESTIONS = ['What should I wear to a wedding?', 'Suggest a traditional outfit under ₹5000', 'Find designers who specialise in ethnic wear', 'Affordable festive kurtis from verified designers in Jaipur'];

export function AssistantWidget() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const h = () => setOpen(true);
    window.addEventListener('loome:assistant', h);
    return () => window.removeEventListener('loome:assistant', h);
  }, []);
  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} className="fixed bottom-[calc(0.75rem+var(--tabbar-h))] right-4 z-40 flex md:bottom-[calc(1.25rem+var(--sa-bottom))] md:right-5 items-center gap-2 rounded-full bg-ink p-3.5 text-sm font-medium md:px-4 md:py-3 text-paper shadow-lift transition hover:-translate-y-0.5" aria-label="Open the LOOME fashion assistant">
          <Sparkles className="h-5 w-5 text-gold-soft md:h-4 md:w-4" /><span className="hidden md:inline">Ask Loome</span>
        </button>
      )}
      {open && <AssistantPanel onClose={() => setOpen(false)} />}
    </>
  );
}

export function AssistantPanel({ onClose, inline = false }: { onClose?: () => void; inline?: boolean }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (msgs.length || busy) end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [msgs, busy]);

  const ask = async (message: string) => {
    if (!message.trim() || busy) return;
    const history = msgs.map((m) => ({ role: m.role, text: m.text })).slice(-6);
    setMsgs((m) => [...m, { role: 'user', text: message }]);
    setText('');
    setBusy(true);
    try {
      const data = await api.post<Reply>('/ai/assistant', { message, history });
      setMsgs((m) => [...m, { role: 'assistant', text: data.reply, data }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: 'assistant', text: e instanceof Error ? e.message : 'The assistant is unavailable.', error: true }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="LOOME fashion assistant" className={inline ? 'card flex h-[560px] flex-col overflow-hidden' : 'fixed inset-x-3 bottom-[calc(0.75rem+var(--sa-bottom))] z-50 flex h-[min(620px,85vh)] flex-col overflow-hidden rounded-3xl border border-line bg-paper shadow-lift animate-fade-up sm:inset-x-auto sm:right-5 sm:w-[400px]'}>
      <header className="flex items-center justify-between border-b border-line px-5 py-4">
        <div>
          <p className="flex items-center gap-2 font-display text-lg"><Sparkles className="h-4 w-4 text-gold" /> Loome Assistant</p>
          <p className="text-[11px] text-muted">Suggestions come from LOOME's catalogue. Check details before ordering.</p>
        </div>
        {onClose && <button onClick={onClose} className="rounded-full p-1.5 text-muted hover:bg-ink/5" aria-label="Close assistant"><X className="h-5 w-5" /></button>}
      </header>
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4" aria-live="polite">
        {!msgs.length && (
          <div>
            <p className="text-sm text-ink-2">Ask about outfits, colours for an occasion, or designers near you.</p>
            <div className="mt-4 flex flex-col gap-2">
              {SUGGESTIONS.map((s) => <button key={s} onClick={() => ask(s)} className="rounded-2xl border border-line bg-white/70 px-3.5 py-2.5 text-left text-sm text-ink-2 transition hover:border-ink/30 hover:text-ink">{s}</button>)}
            </div>
          </div>
        )}
        {msgs.map((m, i) => m.role === 'user' ? (
          <div key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-sm text-paper">{m.text}</div>
        ) : (
          <div key={i} className="max-w-[95%] space-y-3">
            <div className={`rounded-2xl rounded-bl-md px-4 py-3 text-sm ${m.error ? 'bg-danger/5 text-danger' : 'bg-white/80 text-ink-2'}`}>
              {m.text}
              {m.data && <p className="mt-2 text-[10px] font-medium uppercase tracking-wider text-muted">{m.data.label}</p>}
            </div>
            {!!m.data?.products.length && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {m.data.products.map((p) => (
                  <Link key={p.id} to={`/products/${p.slug}`} className="w-32 shrink-0">
                    <div className="aspect-[3/4] overflow-hidden rounded-xl"><ProductImage url={p.images[0]?.url} alt={p.title} /></div>
                    <p className="mt-1.5 line-clamp-1 text-xs font-medium">{p.title}</p>
                    <p className="text-[11px] text-muted">{money(p.basePrice)} · {p.seller.city}</p>
                  </Link>
                ))}
              </div>
            )}
            {!!m.data?.designers.length && (
              <div className="flex flex-wrap gap-2">
                {m.data.designers.map((d) => <Link key={d.id} to={`/designers/${d.slug}`} className="rounded-full border border-line px-3 py-1 text-xs hover:border-ink/40">{d.businessName} · {d.city}</Link>)}
              </div>
            )}
          </div>
        ))}
        {busy && <div className="flex items-center gap-2 text-xs text-muted"><Spinner className="h-4 w-4" /> Looking through the catalogue…</div>}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="flex gap-2 border-t border-line p-3">
        <label className="sr-only" htmlFor="assistant-input">Message</label>
        <input id="assistant-input" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="e.g. colours for a summer haldi" className="input rounded-full" />
        <button disabled={busy || !text.trim()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-paper disabled:opacity-40" aria-label="Send"><Send className="h-4 w-4" /></button>
      </form>
    </section>
  );
}
