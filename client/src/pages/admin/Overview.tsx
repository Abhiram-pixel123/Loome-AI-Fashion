import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, BadgeCheck, Clock, IndianRupee, Package, ShieldAlert, Users, Store } from 'lucide-react';
import { api } from '../../lib/api';
import { money, relative, titleCase } from '../../lib/format';
import { Stat } from '../../components/ui/Misc';
import { Card } from '../../components/Charts';
import { ErrorState, PageLoader } from '../../components/ui/States';

interface O { stats: Record<string, number>; recent: { id: string; action: string; entityType: string; createdAt: string; actor: { name: string; role: string } | null }[]; suspicious: { email: string; failures: number }[] }

export default function AdminOverview() {
  const q = useQuery({ queryKey: ['admin', 'overview'], queryFn: () => api.get<O>('/admin/overview') });
  if (q.isLoading) return <PageLoader />;
  if (q.error) return <ErrorState error={q.error} retry={q.refetch} />;
  const s = q.data!.stats;
  return (
    <div>
      <h1 className="text-3xl">Platform overview</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Live figures from this environment's database (development data is fictional).</p>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total users" value={s.users} icon={<Users className="h-4 w-4" />} hint={`${s.customers} active customers`} />
        <Stat label="Registered sellers" value={s.sellers} icon={<Store className="h-4 w-4" />} hint={`${s.verifiedSellers} verified`} />
        <Stat label="Pending verification" value={s.pendingVerification} icon={<BadgeCheck className="h-4 w-4" />} hint={s.pendingVerification ? <Link to="/admin/verification" className="link">Review queue</Link> : 'Queue empty'} />
        <Stat label="Active orders" value={s.activeOrders} icon={<Package className="h-4 w-4" />} hint={`${s.completedOrders} completed · ${s.cancelledOrders} cancelled`} />
        <Stat label="Gross merchandise value" value={money(s.gmv)} icon={<IndianRupee className="h-4 w-4" />} hint="Captured payments" />
        <Stat label="Commission earned" value={money(s.commission)} icon={<IndianRupee className="h-4 w-4" />} hint="Excludes reversed orders" />
        <Stat label="Refunds" value={money(s.refundsAmount)} icon={<Clock className="h-4 w-4" />} hint={`${s.refundsCount} processed`} />
        <Stat label="Open disputes" value={s.openDisputes} icon={<AlertTriangle className="h-4 w-4" />} hint={s.openDisputes ? <Link to="/admin/disputes" className="link">Handle</Link> : 'None open'} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Security (last 24h)" action={<Link to="/admin/audit-logs" className="text-xs text-muted">Details</Link>}>
          <div className="grid grid-cols-2 gap-4 text-sm"><div><p className="text-muted">Failed logins</p><p className="font-display text-2xl">{s.failedLogins24h}</p></div><div><p className="text-muted">Rate-limited requests</p><p className="font-display text-2xl">{s.rateLimited24h}</p></div></div>
          <p className="mb-2 mt-4 flex items-center gap-1.5 text-xs font-medium"><ShieldAlert className="h-3.5 w-3.5 text-oxblood" />Suspicious accounts (5+ failed logins)</p>
          {q.data!.suspicious.length ? <ul className="text-sm">{q.data!.suspicious.map((x) => <li key={x.email} className="flex justify-between py-1"><span>{x.email}</span><span className="text-danger">{x.failures} failures</span></li>)}</ul> : <p className="text-sm text-muted">Nothing suspicious detected.</p>}
        </Card>
        <Card title="Recent platform activity">
          <ul className="divide-y divide-line text-sm">{q.data!.recent.map((r) => <li key={r.id} className="flex justify-between gap-3 py-2"><span>{titleCase(r.action)} <span className="text-muted">· {r.actor?.name ?? 'System'}</span></span><span className="shrink-0 text-xs text-muted">{relative(r.createdAt)}</span></li>)}</ul>
        </Card>
      </div>
    </div>
  );
}
