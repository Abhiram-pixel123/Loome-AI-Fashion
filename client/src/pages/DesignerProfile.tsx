import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Calendar, Clock, MapPin, MessageCircle, Scissors } from 'lucide-react';
import { api } from '../lib/api';
import { date, money, titleCase } from '../lib/format';
import type { Designer, ProductCard, Review, LoadLevel } from '../types';
import { useAuth } from '../auth/AuthContext';
import { useSeo } from '../hooks/useSeo';
import { Avatar, ProductImage } from '../components/ProductImage';
import { Badge, Stars, Tabs, VerifiedBadge } from '../components/ui/Misc';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, PageLoader } from '../components/ui/States';
import { ProductGrid } from '../components/ProductCard';
import { ChatModal } from '../components/ChatModal';
import { LOAD_LABEL } from '../components/DesignerCard';

interface Resp { seller: Designer; products: ProductCard[]; reviews: Review[]; availability: { level: LoadLevel; acceptingOrders: boolean; availableSlots: number; queueDelayDays: number } }

export default function DesignerProfile() {
  const { slug } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [tab, setTab] = useState<'products' | 'portfolio' | 'reviews' | 'about'>('products');
  const [chat, setChat] = useState(false);
  const q = useQuery({ queryKey: ['designer', slug], queryFn: () => api.get<Resp>(`/designers/${slug}`) });
  useSeo(q.data?.seller.businessName ?? 'Designer', q.data?.seller.tagline ?? undefined);
  if (q.isLoading) return <PageLoader />;
  if (q.error) return <div className="mx-auto max-w-3xl p-6"><ErrorState error={q.error} retry={q.refetch} /></div>;
  const { seller: s, products, reviews, availability } = q.data!;
  const load = LOAD_LABEL[availability.level];

  return (
    <div>
      <div className="h-48 bg-[linear-gradient(120deg,#EFE2C8,#EADBD5)] sm:h-64">
        <div className="grid h-full grid-cols-4 gap-1 opacity-70">{(s.portfolio ?? []).slice(0, 4).map((p, i) => <div key={i} className="overflow-hidden"><ProductImage url={p.imageUrl} alt="" /></div>)}</div>
      </div>
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="-mt-14 flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-end gap-5">
            <Avatar url={s.avatarUrl} name={s.businessName} className="h-28 w-28 border-4 border-paper text-4xl shadow-soft" />
            <div className="pb-1">
              <h1 className="text-3xl sm:text-4xl">{s.businessName}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                <span>{titleCase(s.sellerType)}</span><span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{s.city}, {s.state}</span>
                <Stars value={s.ratingAvg} count={s.ratingCount} />{s.isVerified && <VerifiedBadge />}
              </p>
            </div>
          </div>
          <div className="flex gap-2 pb-1">
            <Button variant="secondary" onClick={() => (user ? setChat(true) : nav(`/login?next=/designers/${slug}`))}><MessageCircle className="h-4 w-4" />Contact</Button>
          </div>
        </div>
        {s.tagline && <p className="mt-6 max-w-2xl font-display text-xl text-ink-2">{s.tagline}</p>}

        <div className="mt-8 grid gap-4 sm:grid-cols-4">
          <div className="card p-4"><p className="text-xs text-muted">Availability</p><p className="mt-1"><Badge tone={load[1]}>{load[0]}</Badge></p>{availability.queueDelayDays > 0 && <p className="mt-1 text-xs text-muted">+{availability.queueDelayDays}d queue at current workload</p>}</div>
          <div className="card p-4"><p className="text-xs text-muted">Typical production</p><p className="mt-1 flex items-center gap-1.5 font-medium"><Clock className="h-4 w-4" />~{s.capacity?.avgProductionDays ?? '—'} days</p></div>
          <div className="card p-4"><p className="text-xs text-muted">Starting price</p><p className="mt-1 font-medium">{money(s.startingPrice)}</p></div>
          <div className="card p-4"><p className="text-xs text-muted">Experience</p><p className="mt-1 flex items-center gap-1.5 font-medium"><Calendar className="h-4 w-4" />{s.experienceYears} years</p></div>
        </div>

        <div className="mt-10">
          <Tabs value={tab} onChange={setTab} tabs={[{ value: 'products', label: 'Products', count: products.length }, { value: 'portfolio', label: 'Portfolio', count: s.portfolio?.length }, { value: 'reviews', label: 'Reviews', count: reviews.length }, { value: 'about', label: 'About & services' }]} />
          <div className="py-8">
            {tab === 'products' && (products.length ? <ProductGrid items={products} /> : <EmptyState title="No products listed yet" />)}
            {tab === 'portfolio' && (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {s.portfolio?.map((p, i) => <figure key={i}><div className="aspect-[3/4] overflow-hidden rounded-2xl"><ProductImage url={p.imageUrl} alt={p.title} /></div><figcaption className="mt-2 text-sm">{p.title}</figcaption></figure>)}
              </div>
            )}
            {tab === 'reviews' && (reviews.length ? (
              <div className="grid gap-4 md:grid-cols-2">{reviews.map((r) => (
                <article key={r.id} className="card p-5"><div className="flex justify-between"><Stars value={r.rating} count={1} /><span className="text-xs text-muted">{date(r.createdAt)}</span></div>{r.text && <p className="mt-2 text-sm text-ink-2">{r.text}</p>}<p className="mt-2 text-xs text-muted">{r.customer.name} · {r.product?.title}</p></article>
              ))}</div>
            ) : <EmptyState title="No reviews yet" />)}
            {tab === 'about' && (
              <div className="grid gap-8 md:grid-cols-2">
                <div><h2 className="text-xl">About</h2><p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-2">{s.bio}</p>{s.pricingInfo && <p className="mt-4 text-sm text-muted">{s.pricingInfo}</p>}</div>
                <div>
                  <h2 className="text-xl">Services</h2>
                  <ul className="mt-2 space-y-2">{s.services.map((x) => <li key={x} className="flex items-center gap-2 text-sm text-ink-2"><Scissors className="h-4 w-4 text-gold" />{x}</li>)}</ul>
                  <div className="mt-4 flex flex-wrap gap-1.5">{s.specializations.map((x) => <Badge key={x}>{x}</Badge>)}</div>
                  {s.isVerified && s.verifiedAt && <p className="mt-6 text-xs text-muted">Verified by LOOME on {date(s.verifiedAt)}. Verification documents are never shown publicly.</p>}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <ChatModal open={chat} onClose={() => setChat(false)} sellerId={s.id} sellerName={s.businessName} />
    </div>
  );
}
