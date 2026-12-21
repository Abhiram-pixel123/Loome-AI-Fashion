import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, qs } from '../../lib/api';
import { dateTime, money, relative, titleCase } from '../../lib/format';
import { Tabs } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Field';
import { ErrorState, PageLoader } from '../../components/ui/States';
import { Bars, Card, Table, Td, TrendLine } from '../../components/Charts';
import { useToast } from '../../components/ui/Toast';

interface An { months: { month: string; customers: number; sellers: number; orders: number; gmv: number; commission: number }[]; categories: { name: string; revenue: number }[]; byStatus: { label: string; count: number }[]; disputes: { type: string; count: number }[] }
export function AdminAnalytics() {
  const q = useQuery({ queryKey: ['admin', 'analytics'], queryFn: () => api.get<An>('/admin/analytics') });
  if (q.isLoading) return <PageLoader />;
  if (q.error) return <ErrorState error={q.error} />;
  const a = q.data!;
  return (
    <div>
      <h1 className="text-3xl">Analytics</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Last six months. Development data is fictional.</p>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Gross merchandise value (₹)"><TrendLine data={a.months} x="month" y="gmv" isMoney /></Card>
        <Card title="Commission (₹)"><TrendLine data={a.months} x="month" y="commission" isMoney /></Card>
        <Card title="Orders per month"><Bars data={a.months} x="month" y="orders" /></Card>
        <Card title="New customers per month"><Bars data={a.months} x="month" y="customers" /></Card>
        <Card title="New sellers per month"><Bars data={a.months} x="month" y="sellers" /></Card>
        <Card title="Revenue by category (₹)"><Bars data={a.categories} x="name" y="revenue" isMoney horizontal height={Math.max(160, a.categories.length * 30)} /></Card>
        <Card title="Orders by status"><Bars data={a.byStatus} x="label" y="count" horizontal height={Math.max(160, a.byStatus.length * 30)} /></Card>
        <Card title="Disputes by type">{a.disputes.length ? <Bars data={a.disputes.map((d) => ({ ...d, type: titleCase(d.type) }))} x="type" y="count" /> : <p className="text-sm text-muted">No disputes recorded.</p>}</Card>
      </div>
    </div>
  );
}

export function AdminAudit() {
  const [tab, setTab] = useState<'audit' | 'security'>('audit');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const logs = useQuery({ queryKey: ['admin', 'audit', action, page], queryFn: () => api.get<{ items: { id: string; action: string; entityType: string; entityId: string | null; ip: string | null; metadata: Record<string, unknown>; createdAt: string; actor: { name: string; role: string } | null }[]; total: number; pageSize: number }>(`/admin/audit-logs${qs({ action, page })}`), enabled: tab === 'audit' });
  const sec = useQuery({ queryKey: ['admin', 'security'], queryFn: () => api.get<{ failedLogins: { id: string; email: string; ip: string | null; reason: string | null; createdAt: string }[]; rateLimited: { id: string; entityId: string; ip: string | null; createdAt: string; metadata: { path?: string } }[]; paymentSignatureFailures: { id: string; action: string; createdAt: string; ip: string | null }[]; lockedAccounts: { id: string; email: string; lockedUntil: string }[] }>('/admin/security'), enabled: tab === 'security' });
  return (
    <div>
      <h1 className="mb-4 text-3xl">Audit & security</h1>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'audit', label: 'Audit log' }, { value: 'security', label: 'Security monitoring' }]} />
      <div className="mt-6">
        {tab === 'audit' ? (
          <>
            <Select aria-label="Action" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} className="mb-4 w-64">
              <option value="">All actions</option>{['SELLER_APPROVED', 'SELLER_REJECTED', 'SELLER_SUSPENDED', 'USER_SUSPENDED', 'USER_RESTORED', 'PRODUCT_REMOVED', 'REFUND_PROCESSED', 'DISPUTE_RESOLVED', 'KYC_VIEWED', 'KYC_FILE_ACCESSED', 'SETTINGS_UPDATED', 'SETTLEMENT_PAID', 'RATE_LIMITED', 'PAYMENT_SIGNATURE_INVALID', 'USER_REGISTERED', 'CHECKOUT_CREATED'].map((a) => <option key={a} value={a}>{titleCase(a)}</option>)}
            </Select>
            <Table head={['When', 'Actor', 'Action', 'Entity', 'IP', 'Details']} empty={!logs.data?.items.length}>
              {logs.data?.items.map((l) => <tr key={l.id}><Td className="whitespace-nowrap text-xs">{dateTime(l.createdAt)}</Td><Td>{l.actor ? `${l.actor.name} (${titleCase(l.actor.role)})` : 'System'}</Td><Td className="font-medium">{titleCase(l.action)}</Td><Td className="text-xs text-muted">{l.entityType}{l.entityId ? ` · ${l.entityId.slice(0, 8)}` : ''}</Td><Td className="text-xs text-muted">{l.ip ?? '—'}</Td><Td className="max-w-64 truncate font-mono text-[11px] text-muted">{Object.keys(l.metadata).length ? JSON.stringify(l.metadata) : ''}</Td></tr>)}
            </Table>
            {logs.data && logs.data.total > logs.data.pageSize && <div className="mt-4 flex justify-end gap-2"><Button size="sm" variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page * logs.data.pageSize >= logs.data.total} onClick={() => setPage(page + 1)}>Next</Button></div>}
          </>
        ) : sec.isLoading ? <PageLoader /> : sec.data && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Recent failed logins"><ul className="max-h-80 overflow-y-auto text-sm">{sec.data.failedLogins.map((f) => <li key={f.id} className="flex justify-between py-1.5"><span>{f.email} <span className="text-xs text-muted">· {f.reason} · {f.ip}</span></span><span className="text-xs text-muted">{relative(f.createdAt)}</span></li>)}{!sec.data.failedLogins.length && <li className="text-muted">None</li>}</ul></Card>
            <Card title="Locked accounts"><ul className="text-sm">{sec.data.lockedAccounts.map((l) => <li key={l.id} className="py-1">{l.email} · until {dateTime(l.lockedUntil)}</li>)}{!sec.data.lockedAccounts.length && <li className="text-muted">None</li>}</ul></Card>
            <Card title="Rate-limited requests (24h)"><ul className="max-h-60 overflow-y-auto text-sm">{sec.data.rateLimited.map((r) => <li key={r.id} className="flex justify-between py-1"><span>{r.entityId} · {r.metadata.path} · {r.ip}</span><span className="text-xs text-muted">{relative(r.createdAt)}</span></li>)}{!sec.data.rateLimited.length && <li className="text-muted">None</li>}</ul></Card>
            <Card title="Payment signature failures"><ul className="text-sm">{sec.data.paymentSignatureFailures.map((r) => <li key={r.id} className="flex justify-between py-1"><span>{titleCase(r.action)} · {r.ip}</span><span className="text-xs text-muted">{relative(r.createdAt)}</span></li>)}{!sec.data.paymentSignatureFailures.length && <li className="text-muted">None</li>}</ul></Card>
          </div>
        )}
      </div>
    </div>
  );
}

type Settings = { commissionRatePercent: number; shippingFeePaise: number; shippingDays: number; returnWindowDays: number; customAlterationWindowDays: number; capacityWarnThreshold: number };
export function AdminSettings() {
  const q = useQuery({ queryKey: ['admin', 'settings'], queryFn: () => api.get<{ settings: Settings }>('/admin/settings') });
  const [f, setF] = useState<Settings | null>(null);
  const toast = useToast();
  const qc = useQueryClient();
  useEffect(() => { if (q.data) setF(q.data.settings); }, [q.data]);
  if (!f) return <PageLoader />;
  const exampleOrder = 500000; // ₹5,000 example only
  const commission = Math.round((exampleOrder * f.commissionRatePercent) / 100);
  const n = (k: keyof Settings, scale = 1) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: Number(e.target.value) * scale });
  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl">Platform settings</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Business rules are configured here rather than hard-coded. Changes apply to new orders only and are audit-logged.</p>
      <Card title="Marketplace commission & fees">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Commission rate (%)" type="number" step="0.5" min={0} max={50} value={f.commissionRatePercent} onChange={n('commissionRatePercent')} />
          <Input label="Shipping fee per order (₹)" type="number" min={0} value={f.shippingFeePaise / 100} onChange={n('shippingFeePaise', 100)} />
        </div>
        <div className="mt-4 rounded-xl bg-paper-2 p-4 text-sm">
          <p className="eyebrow mb-2">Example only</p>
          <p>Order value {money(exampleOrder)} at {f.commissionRatePercent}% → platform {money(commission)}, seller {money(exampleOrder - commission)}.</p>
        </div>
      </Card>
      <Card title="Delivery, returns & capacity" className="mt-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Standard shipping time (days)" type="number" value={f.shippingDays} onChange={n('shippingDays')} />
          <Input label="Return window, ready-made (days)" type="number" value={f.returnWindowDays} onChange={n('returnWindowDays')} />
          <Input label="Alteration window, custom (days)" type="number" value={f.customAlterationWindowDays} onChange={n('customAlterationWindowDays')} />
          <Input label="Capacity warning threshold (%)" type="number" value={Math.round(f.capacityWarnThreshold * 100)} onChange={(e) => setF({ ...f, capacityWarnThreshold: Number(e.target.value) / 100 })} />
        </div>
      </Card>
      <Button className="mt-6" onClick={async () => { try { await api.put('/admin/settings', f); toast.success('Settings saved'); qc.invalidateQueries({ queryKey: ['admin', 'settings'] }); } catch (e) { toast.error(e); } }}>Save settings</Button>
      <p className="mt-6 text-xs text-muted">Planned revenue streams (premium seller plans, featured listings, promoted placements, premium AI tools) will be configured here once built.</p>
    </div>
  );
}
