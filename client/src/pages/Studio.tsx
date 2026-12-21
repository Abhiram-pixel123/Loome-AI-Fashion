import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Minus, Plus, RotateCcw, Send, ShoppingBag, Info } from 'lucide-react';
import clsx from 'clsx';
import { api } from '../lib/api';
import { money } from '../lib/format';
import type { CustomizationOption, Measurement, OptionType, ProductCard, ProductDetail } from '../types';
import { useAuth } from '../auth/AuthContext';
import { useSeo } from '../hooks/useSeo';
import { GarmentArt, parseArt, type Garment, type View } from '../features/studio/GarmentArt';
import { RENDERERS } from '../features/studio/renderer';
import { Button } from '../components/ui/Button';
import { Modal, VerifiedBadge } from '../components/ui/Misc';
import { Select, Textarea } from '../components/ui/Field';
import { EmptyState, ErrorState, PageLoader, Skeleton } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { ProductImage } from '../components/ProductImage';
import { JourneyStrip } from '../components/Journey';

const ORDER: OptionType[] = ['FABRIC', 'COLOR', 'STYLE', 'NECKLINE', 'SLEEVE', 'LENGTH', 'FIT', 'PATTERN', 'EMBROIDERY'];
const LABEL: Record<OptionType, string> = { FABRIC: 'Fabric', COLOR: 'Colour', STYLE: 'Style', NECKLINE: 'Neckline', SLEEVE: 'Sleeves', LENGTH: 'Length', FIT: 'Fit', PATTERN: 'Pattern', EMBROIDERY: 'Embroidery' };

export default function Studio() {
  const [sp] = useSearchParams();
  const slug = sp.get('product');
  useSeo('Loome Studio', 'Customize fabric, colour, neckline, sleeves, length, fit and embroidery with a live preview.');
  return slug ? <Workspace slug={slug} /> : <Picker />;
}

function Picker() {
  const q = useQuery({ queryKey: ['products', 'customizable'], queryFn: () => api.get<{ items: ProductCard[] }>('/products?customizable=true&pageSize=24&sort=rating') });
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <p className="eyebrow mb-2">Loome Studio</p>
      <h1 className="text-4xl sm:text-5xl">Choose a base to customize</h1>
      <p className="mt-2 max-w-xl text-sm text-muted">Each base is offered by a real maker on LOOME, with the options and prices they define.</p>
      <div className="mt-6"><JourneyStrip active="Customize" /></div>
      <div className="mt-8 grid grid-cols-2 gap-5 md:grid-cols-4">
        {q.isLoading && Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="aspect-[3/4]" />)}
        {q.error && <div className="col-span-full"><ErrorState error={q.error} retry={q.refetch} /></div>}
        {q.data?.items.map((p) => (
          <Link key={p.id} to={`/studio?product=${p.slug}`} className="group">
            <div className="aspect-[3/4] overflow-hidden rounded-2xl"><ProductImage url={p.images[0]?.url} alt={p.title} className="transition duration-700 group-hover:scale-105" /></div>
            <p className="mt-2 text-sm font-medium">{p.title}</p>
            <p className="text-xs text-muted">{p.seller.businessName} · from {money(p.basePrice)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Workspace({ slug }: { slug: string }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['product', slug], queryFn: () => api.get<{ product: ProductDetail; estimate: { totalDays: number; acceptingOrders: boolean } }>(`/products/${slug}`) });
  const ms = useQuery({ queryKey: ['measurements'], queryFn: () => api.get<{ measurements: Measurement[] }>('/me/measurements'), enabled: user?.role === 'CUSTOMER' });
  const [sel, setSel] = useState<Partial<Record<OptionType, string>>>({});
  const [view, setView] = useState<View>('front');
  const [zoom, setZoom] = useState(1);
  const [size, setSize] = useState('');
  const [measurementId, setMeasurementId] = useState('');
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteMsg, setQuoteMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const p = q.data?.product;
  const groups = useMemo(() => {
    const g = new Map<OptionType, CustomizationOption[]>();
    for (const o of p?.options ?? []) g.set(o.type, [...(g.get(o.type) ?? []), o]);
    return ORDER.filter((t) => g.has(t)).map((t) => [t, g.get(t)!] as const);
  }, [p]);

  const reset = () => setSel(Object.fromEntries(groups.map(([t, opts]) => [t, opts[0].id])));
  useEffect(() => { if (groups.length) reset(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [groups]);

  if (q.isLoading) return <PageLoader />;
  if (q.error) return <div className="mx-auto max-w-3xl p-6"><ErrorState error={q.error} retry={q.refetch} /></div>;
  if (!p?.isCustomizable) return <div className="mx-auto max-w-3xl p-6"><EmptyState title="This piece isn't customizable" body="Pick another base from the Studio." action={<Link to="/studio" className="link">Back to Studio</Link>} /></div>;

  const chosen = (t: OptionType) => p.options.find((o) => o.id === sel[t]);
  const art = p.images[0]?.url.startsWith('art:') ? parseArt(p.images[0].url) : null;
  const artPattern = art && !art.avatar ? art.spec.pattern : 'solid';
  const spec = {
    garment: (p.garmentType as Garment) ?? 'kurti',
    color: chosen('COLOR')?.value ?? (art && !art.avatar ? art.spec.color : '#6E1F2E'),
    fabric: chosen('FABRIC')?.value,
    pattern: chosen('PATTERN')?.value ?? artPattern,
    neckline: chosen('NECKLINE')?.value,
    sleeve: chosen('SLEEVE')?.value,
    length: chosen('LENGTH')?.value,
    fit: chosen('FIT')?.value,
    embroidery: chosen('EMBROIDERY')?.value,
    style: chosen('STYLE')?.value,
    view,
  };
  const optionIds = Object.values(sel).filter(Boolean) as string[];
  const extras = optionIds.reduce((s, id) => s + (p.options.find((o) => o.id === id)?.priceDelta ?? 0), 0);
  const total = p.basePrice + extras;

  const guard = () => {
    if (!user) { nav(`/login?next=/studio?product=${slug}`); return false; }
    if (user.role !== 'CUSTOMER') { toast.error('Ordering is available on customer accounts.'); return false; }
    return true;
  };
  const addToCart = async () => {
    if (!guard()) return;
    if (p.sizes.length && !size && !measurementId) return toast.error('Choose a size or your measurements.');
    setBusy(true);
    try {
      await api.post('/me/cart', { productId: p.id, optionIds, size: size || undefined, measurementId: measurementId || undefined });
      qc.invalidateQueries({ queryKey: ['cart'] });
      toast.success('Your design was added to the cart');
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  const requestQuote = async () => {
    setBusy(true);
    try {
      await api.post('/me/quotes', { productId: p.id, optionIds, measurementId: measurementId || undefined, message: quoteMsg || undefined });
      toast.success(`Quote requested from ${p.seller.businessName}`);
      setQuoteOpen(false);
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1"><Link to="/studio" className="hover:text-ink">Loome Studio</Link></p>
          <h1 className="text-3xl sm:text-4xl">{p.title}</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted">by <Link to={`/designers/${p.seller.slug}`} className="link text-ink-2">{p.seller.businessName}</Link>{p.seller.isVerified && <VerifiedBadge compact />}</p>
        </div>
        <JourneyStrip active="Visualize" compact />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr]">
        {/* Preview */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="relative overflow-hidden rounded-[28px] border border-line bg-paper-2">
            <div className="flex aspect-[3/4] items-center justify-center overflow-hidden">
              <div className="h-full w-full transition-transform duration-300" style={{ transform: `scale(${zoom})` }}>
                <GarmentArt {...spec} className="h-full w-full" title={`Preview of ${p.title}, ${view} view`} />
              </div>
            </div>
            <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-[11px] font-medium backdrop-blur">
              <Info className="h-3 w-3" /> {RENDERERS['svg-2d'].label}, not a 3D model
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex rounded-full border border-line bg-white p-1" role="group" aria-label="View">
              {(['front', 'back'] as View[]).map((v) => (
                <button key={v} onClick={() => setView(v)} aria-pressed={view === v} className={clsx('rounded-full px-4 py-1.5 text-sm capitalize', view === v ? 'bg-ink text-paper' : 'text-ink-2')}>{v}</button>
              ))}
              <button disabled title="Side view arrives with the 3D renderer" className="cursor-not-allowed rounded-full px-4 py-1.5 text-sm text-muted/60">Side</button>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))} className="rounded-full border border-line bg-white p-2" aria-label="Zoom out"><Minus className="h-4 w-4" /></button>
              <span className="w-12 text-center text-xs tabular-nums text-muted">{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom((z) => Math.min(2, +(z + 0.25).toFixed(2)))} className="rounded-full border border-line bg-white p-2" aria-label="Zoom in"><Plus className="h-4 w-4" /></button>
              <button onClick={reset} className="ml-2 rounded-full border border-line bg-white p-2" aria-label="Reset choices"><RotateCcw className="h-4 w-4" /></button>
            </div>
            <Button variant="ghost" size="sm" disabled title="Planned: React Three Fiber with GLB garments and PBR fabrics"><Box className="h-4 w-4" />3D · 360° (planned)</Button>
          </div>
        </div>

        {/* Controls */}
        <div className="space-y-6">
          {groups.map(([type, opts]) => (
            <fieldset key={type}>
              <legend className="mb-2.5 flex w-full items-center justify-between text-sm font-medium">
                {LABEL[type]}<span className="text-xs font-normal text-muted">{chosen(type)?.label}</span>
              </legend>
              {type === 'COLOR' ? (
                <div className="flex flex-wrap gap-2.5">
                  {opts.map((o) => (
                    <button key={o.id} onClick={() => setSel((s) => ({ ...s, [type]: o.id }))} aria-label={o.label} aria-pressed={sel[type] === o.id} title={o.label}
                      className={clsx('h-9 w-9 rounded-full border-2 transition', sel[type] === o.id ? 'scale-110 border-ink ring-2 ring-ink/10 ring-offset-2 ring-offset-paper' : 'border-white shadow-soft')} style={{ background: o.value }} />
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {opts.map((o) => (
                    <button key={o.id} onClick={() => setSel((s) => ({ ...s, [type]: o.id }))} aria-pressed={sel[type] === o.id}
                      className={clsx('rounded-xl border px-3.5 py-2 text-sm transition', sel[type] === o.id ? 'border-ink bg-ink text-paper' : 'border-line bg-white hover:border-ink/40')}>
                      {o.label}{o.priceDelta > 0 && <span className={clsx('ml-1.5 text-xs', sel[type] === o.id ? 'text-paper/70' : 'text-muted')}>+{money(o.priceDelta)}</span>}
                    </button>
                  ))}
                </div>
              )}
            </fieldset>
          ))}

          <div className="rounded-2xl border border-line bg-white/60 p-5">
            <p className="mb-3 text-sm font-medium">Fit</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {p.sizes.length > 0 && (
                <Select label="Standard size" value={size} onChange={(e) => { setSize(e.target.value); if (e.target.value) setMeasurementId(''); }}>
                  <option value="">Select size</option>{p.sizes.map((s) => <option key={s}>{s}</option>)}
                </Select>
              )}
              <Select label="My measurements" value={measurementId} onChange={(e) => { setMeasurementId(e.target.value); if (e.target.value) setSize(''); }} hint={user?.role === 'CUSTOMER' && !ms.data?.measurements.length ? <Link to="/profile?tab=measurements" className="link">Add measurements</Link> : 'Private. Shared only with this maker.'}>
                <option value="">{user ? 'None' : 'Sign in to use'}</option>{ms.data?.measurements.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </Select>
            </div>
          </div>

          <div className="rounded-2xl bg-ink p-5 text-paper">
            <div className="flex items-baseline justify-between"><span className="text-sm text-paper/70">Base price</span><span className="tabular-nums">{money(p.basePrice)}</span></div>
            <div className="mt-1 flex items-baseline justify-between"><span className="text-sm text-paper/70">Customizations</span><span className="tabular-nums">{extras >= 0 ? '+' : ''}{money(extras)}</span></div>
            <div className="mt-3 flex items-baseline justify-between border-t border-paper/15 pt-3"><span>Estimated price</span><span className="font-display text-2xl tabular-nums">{money(total)}</span></div>
            <p className="mt-1 text-[11px] text-paper/50">Final price is calculated and verified by LOOME at checkout. Delivery in about {q.data!.estimate.totalDays} days.</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={addToCart} loading={busy} disabled={!q.data!.estimate.acceptingOrders}><ShoppingBag className="h-4 w-4" />Add to cart</Button>
              <Button variant="accent" onClick={() => guard() && setQuoteOpen(true)}><Send className="h-4 w-4" />Request quote</Button>
            </div>
            {!q.data!.estimate.acceptingOrders && <p className="mt-2 text-xs text-amber-200">This maker is at capacity right now. You can still request a quote.</p>}
          </div>
        </div>
      </div>

      <Modal open={quoteOpen} onClose={() => setQuoteOpen(false)} title="Request a custom quote">
        <p className="text-sm text-ink-2">{p.seller.businessName} will receive your design choices{measurementId ? ' and selected measurements' : ''}, then reply with a price and production time. Accepting a quote adds it to your cart.</p>
        <ul className="mt-3 flex flex-wrap gap-1.5">{optionIds.map((id) => { const o = p.options.find((x) => x.id === id)!; return <li key={id} className="rounded-full bg-paper-2 px-2.5 py-0.5 text-xs">{LABEL[o.type]}: {o.label}</li>; })}</ul>
        <Textarea className="mt-4" label="Notes for the designer (optional)" value={quoteMsg} onChange={(e) => setQuoteMsg(e.target.value)} maxLength={1000} placeholder="Occasion, date needed by, references…" />
        <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={() => setQuoteOpen(false)}>Cancel</Button><Button onClick={requestQuote} loading={busy}>Send request</Button></div>
      </Modal>
    </div>
  );
}
