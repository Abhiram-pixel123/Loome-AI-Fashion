import { useSearchParams } from 'react-router';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { api, qs } from '../lib/api';
import type { Designer } from '../types';
import { useSeo } from '../hooks/useSeo';
import { DesignerCard } from '../components/DesignerCard';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { Input, Select, Checkbox } from '../components/ui/Field';
import { Button } from '../components/ui/Button';

export default function Designers() {
  const [sp, setSp] = useSearchParams();
  const params = Object.fromEntries(sp.entries());
  useSeo('Find a designer or tailor', 'Browse verified independent designers, tailors and boutiques across India.');
  const cities = useQuery({ queryKey: ['cities'], queryFn: () => api.get<{ cities: string[] }>('/products/cities'), staleTime: 300_000 });
  const q = useQuery({ queryKey: ['designers', params], queryFn: () => api.get<{ items: Designer[]; total: number }>(`/designers${qs({ ...params, pageSize: 24 })}`), placeholderData: keepPreviousData });
  const set = (k: string, v?: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <p className="eyebrow mb-2">Designer discovery</p>
      <h1 className="text-4xl sm:text-5xl">Meet the makers</h1>
      <p className="mt-2 max-w-xl text-sm text-muted">Independent designers, tailors, boutiques and creators. Availability reflects each maker's current workload.</p>
      <div className="mt-8 grid gap-3 rounded-2xl border border-line bg-white/50 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Input aria-label="Search designers" placeholder="Search name, craft or city" defaultValue={params.q} onKeyDown={(e) => e.key === 'Enter' && set('q', (e.target as HTMLInputElement).value)} onBlur={(e) => set('q', e.target.value)} />
        <Select aria-label="Type" value={params.type ?? ''} onChange={(e) => set('type', e.target.value)}>
          <option value="">All types</option><option value="DESIGNER">Designers</option><option value="TAILOR">Tailors</option><option value="BOUTIQUE">Boutiques</option><option value="CREATOR">Creators</option>
        </Select>
        <Select aria-label="City" value={params.city ?? ''} onChange={(e) => set('city', e.target.value)}>
          <option value="">All cities</option>{cities.data?.cities.map((c) => <option key={c}>{c}</option>)}
        </Select>
        <Select aria-label="Sort" value={params.sort ?? 'rating'} onChange={(e) => set('sort', e.target.value)}>
          <option value="rating">Top rated</option><option value="price">Lowest starting price</option><option value="newest">Newest</option>
        </Select>
        <Checkbox className="px-1" label="Verified only" checked={params.verified === 'true'} onChange={(e) => set('verified', e.target.checked ? 'true' : undefined)} />
      </div>
      <div className="mt-8">
        {q.isLoading ? <div className="grid gap-6 md:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-80" />)}</div>
          : q.error ? <ErrorState error={q.error} retry={q.refetch} />
          : !q.data?.items.length ? <EmptyState title="No designers found in this area" body="Try expanding your search or removing a filter." action={<Button variant="secondary" onClick={() => setSp({})}>Reset filters</Button>} />
          : <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{q.data.items.map((d) => <DesignerCard key={d.id} d={d} />)}</div>}
      </div>
    </div>
  );
}
