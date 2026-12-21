import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { date, money, pct, relative, titleCase } from '../../lib/format';
import type { OrderStatus } from '../../types';
import { Badge, Stars, Stat, Tabs, Modal } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { Checkbox, Input, Textarea } from '../../components/ui/Field';
import { PageLoader, ErrorState, EmptyState } from '../../components/ui/States';
import { Bars, Card, Meter, Table, Td, TrendLine } from '../../components/Charts';
import { STATUS_TONE } from '../../components/OrderTimeline';
import { useToast } from '../../components/ui/Toast';
import { useSellerMe } from './shared';

interface SO { id: string; orderNumber: string; status: OrderStatus; statusLabel: string; total: number; sellerEarning: number; createdAt: string; estimatedDeliveryDate: string | null; customer: { name: string }; items: { title: string; quantity: number }[] }

export function SellerOrders() {
  const [sp, setSp] = useSearchParams();
  const status = sp.get('status') ?? '';
  const q = useQuery({ queryKey: ['seller', 'orders', status], queryFn: () => api.get<{ orders: SO[] }>(`/seller/orders${status ? `?status=${status}` : ''}`) });
  return (
    <div>
      <h1 className="mb-4 text-3xl">Orders</h1>
      <Tabs value={status} onChange={(v) => setSp(v ? { status: v } : {})} tabs={[{ value: '', label: 'All' }, { value: 'PAYMENT_CONFIRMED', label: 'To accept' }, { value: 'active', label: 'In production' }, { value: 'SHIPPED', label: 'Shipped' }, { value: 'DELIVERED', label: 'Delivered' }, { value: 'CANCELLED', label: 'Cancelled' }]} />
      <div className="mt-6">
        {q.isLoading ? <PageLoader /> : q.error ? <ErrorState error={q.error} /> : (
          <Table head={['Order', 'Customer', 'Items', 'Status', 'Due', 'Your earning']} empty={!q.data?.orders.length}>
            {q.data?.orders.map((o) => (
              <tr key={o.id} className="hover:bg-paper-2/50">
                <Td><Link to={`/seller/orders/${o.id}`} className="font-medium hover:underline">{o.orderNumber}</Link><p className="text-xs text-muted">{relative(o.createdAt)}</p></Td>
                <Td>{o.customer.name}</Td>
                <Td className="max-w-56 truncate">{o.items.map((i) => `${i.title} ×${i.quantity}`).join(', ')}</Td>
                <Td><Badge tone={STATUS_TONE[o.status]}>{o.statusLabel}</Badge></Td>
                <Td>{['DELIVERED', 'CANCELLED', 'REJECTED'].includes(o.status) ? '—' : date(o.estimatedDeliveryDate)}</Td>
                <Td className="tabular-nums">{money(o.sellerEarning)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </div>
  );
}

export function SellerCustomers() {
  const q = useQuery({ queryKey: ['seller', 'customers'], queryFn: () => api.get<{ customers: { id: string; name: string; orders: number; spent: number; lastOrderAt: string }[] }>('/seller/customers') });
  if (q.isLoading) return <PageLoader />;
  return (
    <div>
      <h1 className="mb-1 text-3xl">Customers</h1>
      <p className="mb-6 text-sm text-muted">People who have ordered from you. Contact details stay private; use messages to reach them.</p>
      <Table head={['Customer', 'Orders', 'Total spent', 'Last order']} empty={!q.data?.customers.length}>
        {q.data?.customers.map((c) => <tr key={c.id}><Td className="font-medium">{c.name}</Td><Td>{c.orders}</Td><Td className="tabular-nums">{money(c.spent)}</Td><Td>{date(c.lastOrderAt)}</Td></tr>)}
      </Table>
    </div>
  );
}

export function SellerEarnings() {
  const q = useQuery({ queryKey: ['seller', 'earnings'], queryFn: () => api.get<{ summary: { paid: number; eligible: number; pending: number; onHold: number; commission: number }; commissionRatePercent: number; settlements: { id: string; grossAmount: number; commissionAmount: number; netAmount: number; status: string; eligibleAt: string | null; paidAt: string | null; reference: string | null; order: { orderNumber: string } }[] }>('/seller/earnings') });
  if (q.isLoading) return <PageLoader />;
  if (q.error) return <ErrorState error={q.error} />;
  const { summary, settlements, commissionRatePercent } = q.data!;
  return (
    <div>
      <h1 className="mb-6 text-3xl">Earnings</h1>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Paid out" value={money(summary.paid)} />
        <Stat label="Ready for payout" value={money(summary.eligible)} hint="Return window has passed" />
        <Stat label="Pending" value={money(summary.pending)} hint="Orders in progress or in return window" />
        <Stat label="On hold" value={money(summary.onHold)} hint="Open customer requests" />
      </div>
      <p className="mt-4 text-xs text-muted">Current platform commission: {commissionRatePercent}% (set by LOOME admins; each order keeps the rate it was placed at). Payouts are recorded by admins; automated bank transfers via the payment gateway are planned.</p>
      <div className="mt-6">
        <Table head={['Order', 'Gross', 'Commission', 'Net', 'Status', 'Eligible / paid']} empty={!settlements.length}>
          {settlements.map((s) => <tr key={s.id}><Td>{s.order.orderNumber}</Td><Td className="tabular-nums">{money(s.grossAmount)}</Td><Td className="tabular-nums text-muted">−{money(s.commissionAmount)}</Td><Td className="font-medium tabular-nums">{money(s.netAmount)}</Td><Td><Badge tone={s.status === 'PAID' ? 'green' : s.status === 'ELIGIBLE' ? 'gold' : s.status === 'REVERSED' || s.status === 'ON_HOLD' ? 'red' : 'neutral'}>{titleCase(s.status)}</Badge></Td><Td className="text-xs text-muted">{s.paidAt ? `Paid ${date(s.paidAt)} · ${s.reference}` : s.eligibleAt ? date(s.eligibleAt) : 'After delivery'}</Td></tr>)}
        </Table>
      </div>
    </div>
  );
}

interface An { months: { month: string; sales: number; orders: number; earnings: number }[]; byStatus: { label: string; count: number }[]; topProducts: { title: string; units: number; revenue: number }[]; completionRate: number | null; cancellationRate: number | null; avgFulfilmentDays: number | null; rating: { avg: number; count: number }; load: { utilization: number; activeOrders: number; maxActiveOrders: number }; lowStock: { size: string; quantity: number; product: { title: string } }[] }
export function SellerAnalytics() {
  const q = useQuery({ queryKey: ['seller', 'analytics'], queryFn: () => api.get<An>('/seller/analytics') });
  if (q.isLoading) return <PageLoader />;
  if (q.error) return <ErrorState error={q.error} />;
  const a = q.data!;
  return (
    <div>
      <h1 className="mb-6 text-3xl">Analytics</h1>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Completion rate" value={pct(a.completionRate)} />
        <Stat label="Cancellation rate" value={pct(a.cancellationRate)} />
        <Stat label="Avg. order to delivery" value={a.avgFulfilmentDays ? `${a.avgFulfilmentDays.toFixed(1)} days` : '—'} />
        <Stat label="Customer rating" value={a.rating.count ? a.rating.avg.toFixed(2) : '—'} hint={`${a.rating.count} reviews`} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Sales by month (₹)"><TrendLine data={a.months} x="month" y="sales" isMoney /></Card>
        <Card title="Orders by month"><Bars data={a.months} x="month" y="orders" /></Card>
        <Card title="Orders by status"><Bars data={a.byStatus} x="label" y="count" horizontal height={Math.max(160, a.byStatus.length * 30)} /></Card>
        <Card title="Most popular products">
          {a.topProducts.length ? <ul className="divide-y divide-line text-sm">{a.topProducts.map((t) => <li key={t.title} className="flex justify-between py-2.5"><span>{t.title}</span><span className="text-muted">{t.units} sold · <span className="text-ink">{money(t.revenue)}</span></span></li>)}</ul> : <p className="text-sm text-muted">No sales yet.</p>}
        </Card>
        <Card title="Capacity utilization"><Meter value={a.load.utilization} label={`${a.load.activeOrders} of ${a.load.maxActiveOrders} slots`} /></Card>
        <Card title="Low stock">{a.lowStock.length ? <ul className="text-sm">{a.lowStock.map((l, i) => <li key={i} className="flex justify-between py-1"><span>{l.product.title} · {l.size}</span><span className="text-oxblood">{l.quantity} left</span></li>)}</ul> : <p className="text-sm text-muted">All sizes are well stocked.</p>}</Card>
      </div>
      <p className="mt-4 text-xs text-muted">Conversion rate needs product-view tracking, which is planned.</p>
    </div>
  );
}

export function SellerCapacity() {
  const me = useSellerMe();
  const qc = useQueryClient();
  const toast = useToast();
  const [f, setF] = useState<null | { maxActiveOrders: number; dailyCapacity: number; avgProductionDays: number; autoPause: boolean; manuallyPaused: boolean }>(null);
  if (me.isLoading) return <PageLoader />;
  const c = f ?? me.data!.seller.capacity ?? { maxActiveOrders: 20, dailyCapacity: 3, avgProductionDays: 7, autoPause: true, manuallyPaused: false };
  const load = me.data!.load;
  const save = async () => { try { await api.put('/seller/capacity', c); toast.success('Capacity updated'); setF(null); qc.invalidateQueries({ queryKey: ['seller'] }); } catch (e) { toast.error(e); } };
  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl">Capacity</h1>
      <p className="mt-1 text-sm text-muted">Tell LOOME how much you can make. We use it to keep delivery promises realistic for your customers.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Active orders" value={`${load.activeOrders} / ${load.maxActiveOrders}`} />
        <Stat label="Free slots" value={load.availableSlots} />
        <Stat label="Queue delay for new orders" value={`${load.queueDelayDays} days`} />
      </div>
      <div className="mt-4"><Meter value={load.utilization} label="Workload" /></div>
      <Card title="Settings" className="mt-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Maximum active orders" type="number" min={1} value={c.maxActiveOrders} onChange={(e) => setF({ ...c, maxActiveOrders: Number(e.target.value) })} />
          <Input label="Orders you can finish per day" type="number" min={1} value={c.dailyCapacity} onChange={(e) => setF({ ...c, dailyCapacity: Number(e.target.value) })} />
          <Input label="Average production days" type="number" min={1} value={c.avgProductionDays} onChange={(e) => setF({ ...c, avgProductionDays: Number(e.target.value) })} />
        </div>
        <div className="mt-4 space-y-3">
          <Checkbox label="Automatically pause new orders when I reach the maximum" checked={c.autoPause} onChange={(e) => setF({ ...c, autoPause: e.target.checked })} />
          <Checkbox label="Pause new orders now (vacation / festival rush)" checked={c.manuallyPaused} onChange={(e) => setF({ ...c, manuallyPaused: e.target.checked })} />
        </div>
        <Button className="mt-5" onClick={save} disabled={!f}>Save capacity</Button>
      </Card>
      <Card title="How it works" className="mt-6">
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-2">
          <li>At 80% of your maximum, you're shown as busy and new delivery estimates include queue time (active orders ÷ daily capacity).</li>
          <li>At 100%, with auto-pause on, checkout is paused for your products and customers are shown similar makers who are taking orders.</li>
          <li>Orders already placed are never affected.</li>
        </ul>
      </Card>
    </div>
  );
}

interface Quote { id: string; status: string; message: string | null; createdAt: string; quotedPrice: number | null; quotedDays: number | null; customer: { name: string }; product: { title: string; basePrice: number }; spec: { options?: { type: string; label: string }[]; listPrice?: number }; measurement: Record<string, string | null> | null }
export function SellerQuotes() {
  const q = useQuery({ queryKey: ['seller', 'quotes'], queryFn: () => api.get<{ quotes: Quote[] }>('/seller/quotes') });
  const qc = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState<Quote | null>(null);
  const [f, setF] = useState({ price: '', days: '', note: '' });
  const respond = async (action: 'quote' | 'decline') => {
    try { await api.post(`/seller/quotes/${open!.id}/respond`, { action, price: f.price ? Number(f.price) : undefined, days: f.days ? Number(f.days) : undefined, note: f.note || undefined }); toast.success(action === 'quote' ? 'Quote sent' : 'Request declined'); setOpen(null); qc.invalidateQueries({ queryKey: ['seller', 'quotes'] }); } catch (e) { toast.error(e); }
  };
  if (q.isLoading) return <PageLoader />;
  return (
    <div>
      <h1 className="mb-6 text-3xl">Quote requests</h1>
      {!q.data?.quotes.length ? <EmptyState title="No quote requests yet" body="Customers can request a custom quote from Loome Studio." /> : (
        <div className="space-y-3">
          {q.data.quotes.map((x) => (
            <div key={x.id} className="card flex flex-wrap items-start justify-between gap-4 p-5 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{x.product.title} · <span className="font-normal text-muted">{x.customer.name}, {relative(x.createdAt)}</span></p>
                <p className="mt-1 text-xs text-muted">{(x.spec.options ?? []).map((o) => `${titleCase(o.type)}: ${o.label}`).join(' · ') || 'Standard design'} · list price {money(x.spec.listPrice ?? x.product.basePrice)}</p>
                {x.message && <p className="mt-2 text-ink-2">“{x.message}”</p>}
                {x.quotedPrice != null && <p className="mt-2">Your quote: {money(x.quotedPrice)} · {x.quotedDays} days</p>}
              </div>
              <div className="flex items-center gap-2"><Badge tone={x.status === 'REQUESTED' ? 'amber' : x.status === 'ACCEPTED' ? 'green' : 'neutral'}>{titleCase(x.status)}</Badge>{x.status === 'REQUESTED' && <Button size="sm" onClick={() => { setOpen(x); setF({ price: String((x.spec.listPrice ?? x.product.basePrice) / 100), days: '', note: '' }); }}>Respond</Button>}</div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!open} onClose={() => setOpen(null)} title="Respond to quote request">
        {open?.measurement && <div className="mb-4 rounded-xl bg-paper-2 p-3 text-xs"><p className="mb-1 font-medium">Customer measurements (private)</p>{['chest', 'waist', 'hips', 'shoulder', 'sleeveLength', 'height'].filter((k) => open.measurement![k]).map((k) => <span key={k} className="mr-3">{titleCase(k.replace(/([A-Z])/g, ' $1'))}: {open.measurement![k]} cm</span>)}</div>}
        <div className="grid grid-cols-2 gap-3"><Input label="Price (₹)" type="number" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /><Input label="Production days" type="number" value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })} /></div>
        <Textarea className="mt-3" label="Note to customer" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        <div className="mt-4 flex justify-between"><Button variant="ghost" onClick={() => respond('decline')}>Decline</Button><Button onClick={() => respond('quote')}>Send quote</Button></div>
      </Modal>
    </div>
  );
}

export function SellerReviews() {
  const q = useQuery({ queryKey: ['seller', 'reviews'], queryFn: () => api.get<{ reviews: { id: string; rating: number; text: string | null; createdAt: string; customer: { name: string }; product: { title: string } }[] }>('/seller/reviews') });
  if (q.isLoading) return <PageLoader />;
  return (
    <div>
      <h1 className="mb-6 text-3xl">Reviews</h1>
      {!q.data?.reviews.length ? <EmptyState title="No reviews yet" body="Customers can review after their order is delivered." /> : (
        <div className="grid gap-4 md:grid-cols-2">{q.data.reviews.map((r) => <article key={r.id} className="card p-5"><div className="flex justify-between"><Stars value={r.rating} count={1} /><span className="text-xs text-muted">{date(r.createdAt)}</span></div>{r.text && <p className="mt-2 text-sm">{r.text}</p>}<p className="mt-2 text-xs text-muted">{r.customer.name.split(' ')[0]} · {r.product.title}</p></article>)}</div>
      )}
    </div>
  );
}
