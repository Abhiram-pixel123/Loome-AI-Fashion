import { useSearchParams } from 'react-router';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import clsx from 'clsx';
import { api, qs } from '../lib/api';
import type { ProductCard } from '../types';
import { useSeo } from '../hooks/useSeo';
import { ProductGrid } from '../components/ProductCard';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { Button } from '../components/ui/Button';
import { Checkbox, Input, Select } from '../components/ui/Field';

interface Cat { id: string; name: string; slug: string; _count: { products: number } }
const FILTER_KEYS = ['q', 'category', 'minPrice', 'maxPrice', 'city', 'minRating', 'customizable', 'verified', 'maxDays', 'fabric'] as const;

export default function Marketplace() {
  const [sp, setSp] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const params = Object.fromEntries(sp.entries());
  const page = Number(params.page ?? 1);
  useSeo(params.q ? `"${params.q}" on LOOME` : 'Marketplace', 'Browse handcrafted and customizable fashion from independent Indian tailors and designers.');

  const cats = useQuery({ queryKey: ['categories'], queryFn: () => api.get<{ categories: Cat[] }>('/categories'), staleTime: 300_000 });
  const cities = useQuery({ queryKey: ['cities'], queryFn: () => api.get<{ cities: string[] }>('/products/cities'), staleTime: 300_000 });
  const list = useQuery({
    queryKey: ['products', params],
    queryFn: () => api.get<{ items: ProductCard[]; total: number; pageSize: number }>(`/products${qs({ ...params, pageSize: 24 })}`),
    placeholderData: keepPreviousData,
  });

  const set = (k: string, v?: string) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v); else n.delete(k);
    n.delete('page');
    setSp(n, { replace: true });
  };
  const active = FILTER_KEYS.filter((k) => params[k]);
  const pages = list.data ? Math.ceil(list.data.total / list.data.pageSize) : 1;

  const filters = (
    <div className="space-y-6">
      <div>
        <p className="eyebrow mb-3">Category</p>
        <div className="space-y-1">
          <button onClick={() => set('category')} className={clsx('block w-full rounded-lg px-2 py-1.5 text-left text-sm', !params.category ? 'bg-ink/5 font-medium' : 'text-ink-2 hover:bg-ink/5')}>All</button>
          {cats.data?.categories.map((c) => (
            <button key={c.slug} onClick={() => set('category', c.slug)} className={clsx('flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm', params.category === c.slug ? 'bg-ink/5 font-medium' : 'text-ink-2 hover:bg-ink/5')}>
              {c.name}<span className="text-xs text-muted">{c._count.products}</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="eyebrow mb-3">Price (₹)</p>
        <div className="flex gap-2">
          <Input type="number" min={0} placeholder="Min" aria-label="Minimum price" defaultValue={params.minPrice} onBlur={(e) => set('minPrice', e.target.value)} />
          <Input type="number" min={0} placeholder="Max" aria-label="Maximum price" defaultValue={params.maxPrice} onBlur={(e) => set('maxPrice', e.target.value)} />
        </div>
      </div>
      <Select label="Location" value={params.city ?? ''} onChange={(e) => set('city', e.target.value)}>
        <option value="">Anywhere</option>
        {cities.data?.cities.map((c) => <option key={c}>{c}</option>)}
      </Select>
      <Select label="Rating" value={params.minRating ?? ''} onChange={(e) => set('minRating', e.target.value)}>
        <option value="">Any rating</option><option value="4">4★ & up</option><option value="4.5">4.5★ & up</option>
      </Select>
      <Select label="Production time" value={params.maxDays ?? ''} onChange={(e) => set('maxDays', e.target.value)}>
        <option value="">Any</option><option value="5">Within 5 days</option><option value="10">Within 10 days</option><option value="15">Within 15 days</option>
      </Select>
      <Select label="Fabric" value={params.fabric ?? ''} onChange={(e) => set('fabric', e.target.value)}>
        <option value="">Any fabric</option>
        {['Cotton', 'Silk', 'Linen', 'Khadi', 'Georgette', 'Velvet', 'Organza'].map((f) => <option key={f}>{f}</option>)}
      </Select>
      <div className="space-y-3">
        <Checkbox label="Customizable only" checked={params.customizable === 'true'} onChange={(e) => set('customizable', e.target.checked ? 'true' : undefined)} />
        <Checkbox label="Verified sellers only" checked={params.verified === 'true'} onChange={(e) => set('verified', e.target.checked ? 'true' : undefined)} />
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Marketplace</p>
          <h1 className="text-4xl sm:text-5xl">{params.q ? <>Results for “{params.q}”</> : cats.data?.categories.find((c) => c.slug === params.category)?.name ?? 'All fashion'}</h1>
          <p className="mt-2 text-sm text-muted" aria-live="polite">{list.data ? `${list.data.total} pieces` : ' '}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" className="lg:hidden" onClick={() => setShowFilters(true)}><SlidersHorizontal className="h-4 w-4" /> Filters{active.length ? ` (${active.length})` : ''}</Button>
          <Select aria-label="Sort" value={params.sort ?? 'newest'} onChange={(e) => set('sort', e.target.value)} className="w-44">
            <option value="newest">Newest</option><option value="rating">Top rated</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="fastest">Fastest to make</option>
          </Select>
        </div>
      </div>

      {active.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {active.map((k) => (
            <button key={k} onClick={() => set(k)} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-xs">
              {k === 'q' ? `“${params[k]}”` : k === 'customizable' ? 'Customizable' : k === 'verified' ? 'Verified' : `${k}: ${params[k]}`}<X className="h-3 w-3" aria-label="Remove filter" />
            </button>
          ))}
          <button onClick={() => setSp({}, { replace: true })} className="text-xs text-muted underline">Clear all</button>
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block" aria-label="Filters">{filters}</aside>
        {showFilters && (
          <div className="fixed inset-0 z-50 bg-ink/40 lg:hidden" onClick={() => setShowFilters(false)}>
            <div className="absolute inset-y-0 left-0 w-80 max-w-[85vw] overflow-y-auto bg-paper p-6" onClick={(e) => e.stopPropagation()}>
              <div className="mb-6 flex items-center justify-between"><p className="font-display text-xl">Filters</p><button onClick={() => setShowFilters(false)} aria-label="Close filters"><X className="h-5 w-5" /></button></div>
              {filters}
            </div>
          </div>
        )}
        <div>
          {list.isLoading ? (
            <div className="grid grid-cols-2 gap-6 md:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="aspect-[3/4]" />)}</div>
          ) : list.error ? (
            <ErrorState error={list.error} retry={list.refetch} />
          ) : !list.data?.items.length ? (
            <EmptyState title="Nothing matches yet" body="Try removing a filter or searching for something broader, like “kurti” or a city name." action={<Button variant="secondary" onClick={() => setSp({})}>Clear filters</Button>} />
          ) : (
            <>
              <div className={clsx(list.isFetching && 'opacity-60 transition')}><ProductGrid items={list.data.items} /></div>
              {pages > 1 && (
                <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
                  <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setSp((p) => { p.set('page', String(page - 1)); return p; })}>Previous</Button>
                  <span className="px-3 text-sm text-muted">Page {page} of {pages}</span>
                  <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => setSp((p) => { p.set('page', String(page + 1)); return p; })}>Next</Button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
