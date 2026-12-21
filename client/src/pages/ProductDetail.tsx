import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Heart, MapPin, MessageCircle, RotateCcw, Truck, Wand2, AlertTriangle } from 'lucide-react';
import clsx from 'clsx';
import { api } from '../lib/api';
import { date, money, titleCase } from '../lib/format';
import type { Measurement, ProductDetail as PD, Review } from '../types';
import { useAuth } from '../auth/AuthContext';
import { useSeo } from '../hooks/useSeo';
import { useFavorites } from '../hooks/useFavorites';
import { ProductImage, Avatar } from '../components/ProductImage';
import { Badge, Stars, VerifiedBadge } from '../components/ui/Misc';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Field';
import { ErrorState, PageLoader, EmptyState } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { ChatModal } from '../components/ChatModal';
import { JourneyStrip } from '../components/Journey';

interface Resp {
  product: PD; reviews: Review[];
  estimate: { productionDays: number; shippingDays: number; totalDays: number; estimatedDate: string; level: string; acceptingOrders: boolean };
  alternatives: { id: string; businessName: string; slug: string; city: string }[];
}

export const RETURN_COPY = {
  STANDARD_RETURN: 'Returns accepted within the platform return window if unused.',
  ALTERATION_ONLY: 'Made for you: not returnable, but eligible for alteration or reproduction requests.',
  NO_RETURN: 'This item cannot be returned.',
};

export default function ProductDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const fav = useFavorites();
  const [img, setImg] = useState(0);
  const [size, setSize] = useState('');
  const [measurementId, setMeasurementId] = useState('');
  const [chat, setChat] = useState(false);

  const q = useQuery({ queryKey: ['product', slug], queryFn: () => api.get<Resp>(`/products/${slug}`) });
  const ms = useQuery({ queryKey: ['measurements'], queryFn: () => api.get<{ measurements: Measurement[] }>('/me/measurements'), enabled: user?.role === 'CUSTOMER' });
  useSeo(q.data?.product.title ?? 'Product', q.data?.product.description.slice(0, 150));

  const add = useMutation({
    mutationFn: () => api.post('/me/cart', { productId: q.data!.product.id, size: size || undefined, measurementId: measurementId || undefined, quantity: 1 }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cart'] }),
  });

  if (q.isLoading) return <PageLoader />;
  if (q.error) return <div className="mx-auto max-w-3xl p-6"><ErrorState error={q.error} retry={q.refetch} /></div>;
  const { product: p, reviews, estimate, alternatives } = q.data!;
  const stock = (s: string) => (p.madeToOrder ? Infinity : p.inventory.find((i) => i.size === s)?.quantity ?? 0);
  const needsSize = p.sizes.length > 0;

  const guard = () => {
    if (!user) { nav(`/login?next=/products/${slug}`); return false; }
    if (user.role !== 'CUSTOMER') { toast.error('Shopping is available on customer accounts.'); return false; }
    if (needsSize && !size && !measurementId) { toast.error('Choose a size, or use your saved measurements.'); return false; }
    return true;
  };
  const addToCart = async (buyNow = false) => {
    if (!guard()) return;
    try {
      await add.mutateAsync();
      if (buyNow) nav('/checkout'); else toast.success('Added to your cart');
    } catch (e) { toast.error(e); }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <nav className="mb-6 text-xs text-muted" aria-label="Breadcrumb">
        <Link to="/marketplace" className="hover:text-ink">Marketplace</Link> / <Link to={`/marketplace?category=${p.category.slug}`} className="hover:text-ink">{p.category.name}</Link> / <span className="text-ink-2">{p.title}</span>
      </nav>
      <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div className="flex min-w-0 flex-col-reverse gap-3 self-start sm:flex-row sm:items-start">
          <div className="flex gap-3 sm:flex-col">
            {p.images.map((im, i) => (
              <button key={im.id} onClick={() => setImg(i)} className={clsx('aspect-[3/4] w-16 overflow-hidden rounded-xl border-2 sm:w-20', i === img ? 'border-ink' : 'border-transparent opacity-70 hover:opacity-100')} aria-label={`Show image ${i + 1}`}>
                <ProductImage url={im.url} alt={im.alt} />
              </button>
            ))}
          </div>
          <div className="relative aspect-[3/4] min-w-0 flex-1 overflow-hidden rounded-3xl bg-paper-2">
            <ProductImage url={p.images[img]?.url} alt={p.images[img]?.alt || p.title} />
            {p.images[img]?.url.startsWith('art:') && <span className="absolute bottom-3 left-3 rounded-full bg-white/80 px-2.5 py-1 text-[10px] text-muted backdrop-blur">Illustration (demo data)</span>}
          </div>
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{p.category.name}</Badge>
            {p.isCustomizable && <Badge tone="gold">Customizable</Badge>}
            {p.madeToOrder && <Badge>Made to order</Badge>}
          </div>
          <h1 className="mt-3 text-4xl leading-tight">{p.title}</h1>
          <div className="mt-3 flex items-center gap-4">
            <p className="text-2xl font-semibold tabular-nums">{money(p.basePrice)}</p>
            <Stars value={p.ratingAvg} count={p.ratingCount} size="md" />
          </div>
          {p.isCustomizable && <p className="mt-1 text-xs text-muted">Base price. Customizations may change the final price, calculated at checkout.</p>}

          <Link to={`/designers/${p.seller.slug}`} className="mt-6 flex items-center gap-3 rounded-2xl border border-line bg-white/60 p-3 transition hover:border-ink/30">
            <Avatar url={p.seller.avatarUrl} name={p.seller.businessName} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{p.seller.businessName}</p>
              <p className="flex items-center gap-2 text-xs text-muted"><MapPin className="h-3 w-3" />{p.seller.city}, {p.seller.state} · {titleCase(p.seller.sellerType)}</p>
            </div>
            {p.seller.isVerified && <VerifiedBadge />}
          </Link>

          {needsSize && (
            <div className="mt-6">
              <div className="mb-2 flex items-center justify-between"><p className="text-sm font-medium">Size</p>{!p.madeToOrder && <p className="text-xs text-muted">Ready-made stock</p>}</div>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Size">
                {p.sizes.map((s) => {
                  const n = stock(s);
                  return (
                    <button key={s} role="radio" aria-checked={size === s} disabled={n <= 0} onClick={() => { setSize(s); setMeasurementId(''); }}
                      className={clsx('min-w-12 rounded-xl border px-3 py-2 text-sm transition disabled:cursor-not-allowed disabled:line-through disabled:opacity-40', size === s ? 'border-ink bg-ink text-paper' : 'border-line bg-white hover:border-ink/40')}>
                      {s}{n > 0 && n <= 2 && <span className="ml-1 text-[10px] text-oxblood">{n} left</span>}
                    </button>
                  );
                })}
              </div>
              {p.isCustomizable && user?.role === 'CUSTOMER' && (
                <Select className="mt-3" label="Or tailor to my measurements" value={measurementId} onChange={(e) => { setMeasurementId(e.target.value); if (e.target.value) setSize(''); }} hint={!ms.data?.measurements.length ? <Link to="/profile?tab=measurements" className="link">Add measurements to your profile</Link> : 'Shared only with this designer if you order.'}>
                  <option value="">Use standard size</option>
                  {ms.data?.measurements.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                </Select>
              )}
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3">
            <Button size="lg" onClick={() => addToCart(false)} loading={add.isPending} disabled={!estimate.acceptingOrders}>Add to cart</Button>
            <Button size="lg" variant="accent" onClick={() => addToCart(true)} disabled={!estimate.acceptingOrders}>Buy now</Button>
            {p.isCustomizable && <Button size="lg" variant="secondary" onClick={() => nav(`/studio?product=${p.slug}`)}><Wand2 className="h-4 w-4" />Customize</Button>}
            <Button size="lg" variant="secondary" onClick={() => (user ? setChat(true) : nav(`/login?next=/products/${slug}`))} className={p.isCustomizable ? '' : 'col-span-2'}><MessageCircle className="h-4 w-4" />Chat with designer</Button>
          </div>
          <button onClick={() => fav.toggle(p.id)} className="mt-3 inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink" aria-pressed={fav.ids.has(p.id)}>
            <Heart className={clsx('h-4 w-4', fav.ids.has(p.id) && 'fill-oxblood text-oxblood')} /> {fav.ids.has(p.id) ? 'Saved to favorites' : 'Save to favorites'}
          </button>

          {!estimate.acceptingOrders && (
            <div className="mt-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm">
              <p className="flex items-center gap-2 font-medium text-amber-900"><AlertTriangle className="h-4 w-4" /> This designer is at full capacity and has paused new orders.</p>
              {alternatives.length > 0 && <p className="mt-2 text-amber-900/80">Similar makers taking orders: {alternatives.map((a, i) => <span key={a.id}>{i > 0 && ', '}<Link className="underline" to={`/designers/${a.slug}`}>{a.businessName}</Link> ({a.city})</span>)}</p>}
            </div>
          )}

          <dl className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white/50 text-sm">
            <div className="flex items-start gap-3 p-4"><Clock className="mt-0.5 h-4 w-4 text-muted" /><div><dt className="font-medium">Production time</dt><dd className="text-muted">About {estimate.productionDays} days{estimate.productionDays > p.productionDays ? ` (includes ${estimate.productionDays - p.productionDays} day queue at current workload)` : ''}</dd></div></div>
            <div className="flex items-start gap-3 p-4"><Truck className="mt-0.5 h-4 w-4 text-muted" /><div><dt className="font-medium">Estimated delivery</dt><dd className="text-muted">By {date(estimate.estimatedDate)} · {estimate.shippingDays} days shipping</dd></div></div>
            <div className="flex items-start gap-3 p-4"><RotateCcw className="mt-0.5 h-4 w-4 text-muted" /><div><dt className="font-medium">Returns</dt><dd className="text-muted">{RETURN_COPY[p.returnPolicy]}</dd></div></div>
          </dl>

          <div className="mt-6">
            <h2 className="font-sans text-sm font-medium">About this piece</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-2">{p.description}</p>
            {p.options.some((o) => o.type === 'FABRIC') && <p className="mt-3 text-sm text-muted">Fabrics: {p.options.filter((o) => o.type === 'FABRIC').map((o) => o.label).join(', ')}</p>}
            {p.options.some((o) => o.type === 'COLOR') && (
              <div className="mt-3 flex items-center gap-2"><span className="text-sm text-muted">Colours:</span>{p.options.filter((o) => o.type === 'COLOR').map((o) => <span key={o.id} title={o.label} className="h-5 w-5 rounded-full border border-line" style={{ background: o.value }} />)}</div>
            )}
          </div>
          <div className="mt-6 hidden sm:block"><JourneyStrip active={p.isCustomizable ? 'Customize' : 'Discover'} compact /></div>
        </div>
      </div>

      <section className="mt-16" aria-labelledby="reviews">
        <h2 id="reviews" className="text-3xl">Reviews</h2>
        <p className="mt-1 text-sm text-muted">Only customers with a delivered order can review.</p>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {reviews.length ? reviews.map((r) => (
            <article key={r.id} className="card p-5">
              <div className="flex items-center justify-between"><Stars value={r.rating} count={1} /><span className="text-xs text-muted">{date(r.createdAt)}</span></div>
              {r.text && <p className="mt-2 text-sm text-ink-2">{r.text}</p>}
              <p className="mt-2 text-xs text-muted">— {r.customer.name}, verified purchase</p>
            </article>
          )) : <div className="md:col-span-2"><EmptyState title="No reviews yet" body="Reviews appear here after customers receive their orders." /></div>}
        </div>
      </section>

      <ChatModal open={chat} onClose={() => setChat(false)} sellerId={p.seller.id} sellerName={p.seller.businessName} productId={p.id} preset={`Hi! I have a question about "${p.title}".`} />
    </div>
  );
}
