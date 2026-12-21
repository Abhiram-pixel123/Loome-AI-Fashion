import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, BadgeCheck, Clock, IndianRupee, Package, Sparkles, Star, ArrowRight } from 'lucide-react';
import { api } from '../../lib/api';
import { money, pct, relative } from '../../lib/format';
import { useSellerMe } from './shared';
import { Badge, Stat } from '../../components/ui/Misc';
import { Card, Meter } from '../../components/Charts';
import { PageLoader, ErrorState } from '../../components/ui/States';
import { ButtonLink } from '../../components/ui/Button';
import { STATUS_TONE } from '../../components/OrderTimeline';
import type { OrderStatus } from '../../types';

const STEPS = ['Registration', 'KYC submission', 'Portfolio review', 'Admin review', 'Approved', 'Verified badge', 'Activated'];

export function VerificationBanner({ status, notes }: { status: string; notes?: string | null }) {
  if (status === 'APPROVED') return null;
  const idx = status === 'DRAFT' ? 1 : status === 'PENDING_REVIEW' ? 3 : status === 'REJECTED' ? 1 : 0;
  return (
    <div className={`card mb-6 p-5 ${status === 'REJECTED' || status === 'SUSPENDED' ? 'border-danger/30 bg-danger/5' : 'border-gold/40 bg-gold-soft/20'}`}>
      <p className="font-medium">{status === 'DRAFT' ? 'Complete verification to start selling' : status === 'PENDING_REVIEW' ? 'Your application is under review' : status === 'REJECTED' ? 'Your application needs changes' : 'Your seller account is suspended'}</p>
      <p className="mt-1 text-sm text-ink-2">{status === 'DRAFT' ? 'You can prepare products now. They become visible to customers once LOOME approves your KYC and portfolio.' : status === 'PENDING_REVIEW' ? 'Our team is reviewing your KYC and portfolio. You will be notified by email.' : notes ?? 'Contact support for details.'}</p>
      <ol className="mt-4 flex flex-wrap gap-2 text-[11px]">{STEPS.map((s, i) => <li key={s} className={`rounded-full px-2.5 py-1 ${i < idx ? 'bg-ink text-paper' : i === idx ? 'bg-gold-soft text-ink' : 'bg-white/70 text-muted'}`}>{s}</li>)}</ol>
      {status !== 'PENDING_REVIEW' && status !== 'SUSPENDED' && <ButtonLink to="/seller/profile#verification" size="sm" className="mt-4">Go to verification</ButtonLink>}
    </div>
  );
}

interface Insight { kind: string; title: string; body: string; severity: 'info' | 'warning' | 'opportunity' }

export default function SellerOverview() {
  const me = useSellerMe();
  const orders = useQuery({ queryKey: ['seller', 'orders', 'recent'], queryFn: () => api.get<{ orders: { id: string; orderNumber: string; status: OrderStatus; statusLabel: string; total: number; createdAt: string; customer: { name: string }; items: { title: string }[] }[] }>('/seller/orders') });
  const earn = useQuery({ queryKey: ['seller', 'earnings'], queryFn: () => api.get<{ summary: { paid: number; eligible: number; pending: number; onHold: number } }>('/seller/earnings') });
  const insights = useQuery({ queryKey: ['seller', 'insights'], queryFn: () => api.get<{ insights: Insight[]; summary: string | null; label: string }>('/ai/seller/insights'), staleTime: 300_000 });
  if (me.isLoading) return <PageLoader />;
  if (me.error) return <ErrorState error={me.error} retry={me.refetch} />;
  const { seller, load, verification } = me.data!;
  return (
    <div>
      <h1 className="text-3xl">Good to see you, {seller.businessName}</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Here's your studio today.</p>
      <VerificationBanner status={seller.status} notes={verification?.reviewNotes} />
      {load.level !== 'available' && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>{load.level === 'full' ? 'You are at full capacity. New orders are paused and customers see alternative makers.' : load.level === 'paused' ? 'You have paused new orders.' : `You are at ${pct(load.utilization)} of capacity. Delivery estimates now include a ${load.queueDelayDays}-day queue.`} <Link to="/seller/capacity" className="underline">Manage capacity</Link></div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Waiting for acceptance" value={load.pendingAcceptance} icon={<Clock className="h-4 w-4" />} hint={load.pendingAcceptance ? <Link to="/seller/orders?status=PAYMENT_CONFIRMED" className="link">Review now</Link> : 'All caught up'} />
        <Stat label="Active orders" value={`${load.activeOrders} / ${load.maxActiveOrders}`} icon={<Package className="h-4 w-4" />} />
        <Stat label="Pending earnings" value={money((earn.data?.summary.pending ?? 0) + (earn.data?.summary.eligible ?? 0))} icon={<IndianRupee className="h-4 w-4" />} hint={`${money(earn.data?.summary.paid)} paid out`} />
        <Stat label="Rating" value={seller.ratingCount ? Number(seller.ratingAvg).toFixed(1) : '—'} icon={<Star className="h-4 w-4" />} hint={`${seller.ratingCount} reviews`} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Recent orders" action={<Link to="/seller/orders" className="text-xs text-muted hover:text-ink">View all</Link>}>
          <ul className="divide-y divide-line">
            {orders.data?.orders.slice(0, 6).map((o) => (
              <li key={o.id}><Link to={`/seller/orders/${o.id}`} className="flex items-center justify-between gap-3 py-3 text-sm hover:opacity-80">
                <div className="min-w-0"><p className="truncate font-medium">{o.items.map((i) => i.title).join(', ')}</p><p className="text-xs text-muted">{o.customer.name} · {o.orderNumber} · {relative(o.createdAt)}</p></div>
                <div className="text-right"><p className="tabular-nums">{money(o.total)}</p><Badge tone={STATUS_TONE[o.status]}>{o.statusLabel}</Badge></div>
              </Link></li>
            ))}
            {orders.data?.orders.length === 0 && <li className="py-6 text-center text-sm text-muted">No orders yet.</li>}
          </ul>
        </Card>
        <div className="space-y-6">
          <Card title="Capacity"><Meter value={load.utilization} label={`${load.activeOrders} of ${load.maxActiveOrders} production slots in use`} /><p className="mt-3 text-xs text-muted">Daily capacity {load.dailyCapacity} · queue adds ~{load.queueDelayDays} day(s)</p></Card>
          <Card title="Business insights" action={<Sparkles className="h-4 w-4 text-gold" />}>
            {insights.isLoading ? <p className="text-sm text-muted">Analysing your recent activity…</p> : insights.data && (
              <div className="space-y-3">
                {insights.data.summary && <p className="text-sm text-ink-2">{insights.data.summary}</p>}
                {insights.data.insights.slice(0, 4).map((i, k) => (
                  <div key={k} className={`rounded-xl p-3 text-sm ${i.severity === 'warning' ? 'bg-amber-50' : i.severity === 'opportunity' ? 'bg-sage/10' : 'bg-paper-2'}`}><p className="font-medium">{i.title}</p><p className="text-xs text-ink-2">{i.body}</p></div>
                ))}
                <p className="text-[10px] font-medium uppercase tracking-wider text-muted">{insights.data.label}</p>
              </div>
            )}
          </Card>
          {seller.isVerified && <p className="flex items-center gap-2 text-sm text-sage"><BadgeCheck className="h-4 w-4" />Verified Designer badge active <Link to={`/designers/${seller.slug}`} className="ml-auto inline-flex items-center gap-1 text-xs text-muted">Public profile <ArrowRight className="h-3 w-3" /></Link></p>}
        </div>
      </div>
    </div>
  );
}
