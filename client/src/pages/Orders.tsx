import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api';
import { date, money } from '../lib/format';
import type { OrderStatus } from '../types';
import { useSeo } from '../hooks/useSeo';
import { ProductImage } from '../components/ProductImage';
import { Badge } from '../components/ui/Misc';
import { EmptyState, ErrorState, PageLoader } from '../components/ui/States';
import { ButtonLink } from '../components/ui/Button';
import { STATUS_TONE } from '../components/OrderTimeline';

interface O { id: string; orderNumber: string; status: OrderStatus; statusLabel: string; total: number; createdAt: string; estimatedDeliveryDate: string | null; seller: { businessName: string }; items: { title: string; imageUrl: string | null; quantity: number }[] }

export default function Orders() {
  useSeo('My orders');
  const [sp] = useSearchParams();
  const q = useQuery({ queryKey: ['orders'], queryFn: () => api.get<{ orders: O[] }>('/orders') });
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl">My orders</h1>
      {sp.get('placed') && (
        <div className="mt-6 flex items-center gap-3 rounded-2xl border border-sage/30 bg-sage/10 p-4 text-sm"><CheckCircle2 className="h-5 w-5 text-sage" />Payment verified. Your makers have been notified and will accept your order shortly.</div>
      )}
      <div className="mt-8 space-y-4">
        {q.isLoading ? <PageLoader /> : q.error ? <ErrorState error={q.error} retry={q.refetch} /> : !q.data?.orders.length ? (
          <EmptyState title="No orders yet" body="When you place an order, you can follow every production stage here." action={<ButtonLink to="/marketplace">Start shopping</ButtonLink>} />
        ) : q.data.orders.map((o) => (
          <Link key={o.id} to={`/orders/${o.id}`} className="card flex gap-4 p-4 transition hover:shadow-lift">
            <div className="flex -space-x-6">{o.items.slice(0, 2).map((i, k) => <div key={k} className="aspect-[3/4] w-16 overflow-hidden rounded-xl border-2 border-white"><ProductImage url={i.imageUrl} alt={i.title} /></div>)}</div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><p className="font-medium">{o.items.map((i) => i.title).join(', ')}</p><p className="text-xs text-muted">{o.seller.businessName} · {o.orderNumber} · {date(o.createdAt)}</p></div>
                <p className="font-semibold tabular-nums">{money(o.total)}</p>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs"><Badge tone={STATUS_TONE[o.status]}>{o.statusLabel}</Badge>{!['DELIVERED', 'CANCELLED', 'REJECTED'].includes(o.status) && o.estimatedDeliveryDate && <span className="text-muted">Estimated delivery {date(o.estimatedDeliveryDate)}</span>}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
