import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { date, money, relative, titleCase } from '../lib/format';
import type { Address, Measurement } from '../types';
import { useAuth } from '../auth/AuthContext';
import { useSeo } from '../hooks/useSeo';
import { Badge, Tabs } from '../components/ui/Misc';
import { TwoStepSettings } from '../features/security/TwoStepSettings';
import { Button } from '../components/ui/Button';
import { Input, Textarea } from '../components/ui/Field';
import { EmptyState, PageLoader } from '../components/ui/States';
import { AddressForm } from '../components/AddressForm';
import { useToast } from '../components/ui/Toast';

type Tab = 'personal' | 'addresses' | 'measurements' | 'quotes' | 'payments' | 'security';

export default function Profile() {
  useSeo('Your profile');
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get('tab') as Tab) ?? 'personal';
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl">Your profile</h1>
      <div className="mt-6"><Tabs value={tab} onChange={(t) => setSp({ tab: t })} tabs={[{ value: 'personal', label: 'Personal' }, { value: 'addresses', label: 'Addresses' }, { value: 'measurements', label: 'Measurements' }, { value: 'quotes', label: 'Quotes' }, { value: 'payments', label: 'Payments' }, { value: 'security', label: 'Security' }]} /></div>
      <div className="py-8">
        {tab === 'personal' && <Personal />}
        {tab === 'addresses' && <Addresses />}
        {tab === 'measurements' && <Measurements />}
        {tab === 'quotes' && <Quotes />}
        {tab === 'payments' && <Payments />}
        {tab === 'security' && <Security />}
      </div>
    </div>
  );
}

function Personal() {
  const { user, refetch } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user!.name);
  const [phone, setPhone] = useState(user!.phone ?? '');
  const prof = useQuery({ queryKey: ['customer-profile'], queryFn: () => api.get<{ profile: { stylePreferences: { occasions?: string[]; colors?: string[] } } | null }>('/me/profile') });
  const [prefs, setPrefs] = useState<string | null>(null);
  const prefValue = prefs ?? [...(prof.data?.profile?.stylePreferences.occasions ?? []), ...(prof.data?.profile?.stylePreferences.colors ?? [])].join(', ');
  const save = useMutation({
    mutationFn: () => api.patch('/me/profile', { name, phone: phone || undefined, stylePreferences: { occasions: prefValue.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 10) } }),
    onSuccess: () => { toast.success('Profile saved'); refetch(); },
    onError: (e) => toast.error(e),
  });
  return (
    <form className="max-w-md space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} />
      <Input label="Email" value={user!.email} disabled hint={user!.emailVerified ? 'Verified' : 'Not verified yet'} />
      <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
      <Textarea label="Style preferences" value={prefValue} onChange={(e) => setPrefs(e.target.value)} hint="Occasions or styles you like, comma separated. Used for future recommendations." />
      <Button loading={save.isPending}>Save changes</Button>
    </form>
  );
}

function Addresses() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['addresses'], queryFn: () => api.get<{ addresses: Address[] }>('/me/addresses') });
  const [adding, setAdding] = useState(false);
  if (q.isLoading) return <PageLoader />;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {q.data?.addresses.map((a) => (
          <div key={a.id} className="card p-4 text-sm">
            <div className="flex justify-between"><p className="font-medium">{a.label} {a.isDefault && <Badge tone="green">Default</Badge>}</p>
              <button aria-label="Delete address" onClick={async () => { await api.del(`/me/addresses/${a.id}`).catch(toast.error); qc.invalidateQueries({ queryKey: ['addresses'] }); }} className="text-muted hover:text-danger"><Trash2 className="h-4 w-4" /></button></div>
            <p className="mt-1">{a.fullName} · {a.phone}</p><p className="text-ink-2">{a.line1}, {a.city}, {a.state} {a.postalCode}</p>
          </div>
        ))}
      </div>
      {adding ? <div className="card p-5"><AddressForm onSaved={() => { setAdding(false); qc.invalidateQueries({ queryKey: ['addresses'] }); }} onCancel={() => setAdding(false)} /></div> : <Button variant="secondary" onClick={() => setAdding(true)}>Add address</Button>}
    </div>
  );
}

const FIELDS = [['chest', 'Chest'], ['waist', 'Waist'], ['hips', 'Hips'], ['shoulder', 'Shoulder'], ['sleeveLength', 'Sleeve length'], ['inseam', 'Inseam'], ['height', 'Height']] as const;

function Measurements() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['measurements'], queryFn: () => api.get<{ measurements: Measurement[] }>('/me/measurements') });
  const [editing, setEditing] = useState<Partial<Measurement> | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = async () => {
    const body = Object.fromEntries(Object.entries({ label: editing!.label, unit: 'cm', notes: editing!.notes, ...Object.fromEntries(FIELDS.map(([k]) => [k, editing![k]])) }).filter(([, v]) => v !== '' && v != null));
    try {
      if (editing!.id) await api.put(`/me/measurements/${editing!.id}`, body); else await api.post('/me/measurements', body);
      toast.success('Measurements saved'); setEditing(null); setErrors({}); qc.invalidateQueries({ queryKey: ['measurements'] });
    } catch (e) { if (e instanceof ApiError && e.details) setErrors(e.details as Record<string, string>); else toast.error(e); }
  };
  return (
    <div>
      <p className="mb-4 text-sm text-muted">Your measurements are private. A maker only sees them as part of an order or quote you send them.</p>
      {q.isLoading ? <PageLoader /> : !q.data?.measurements.length && !editing ? <EmptyState title="No measurements saved" body="Add your measurements once and reuse them for tailored orders." action={<Button onClick={() => setEditing({ label: 'My measurements' })}>Add measurements</Button>} /> : (
        <div className="grid gap-3 sm:grid-cols-2">
          {q.data?.measurements.map((m) => (
            <div key={m.id} className="card p-4 text-sm">
              <div className="flex justify-between"><p className="font-medium">{m.label}</p><div className="flex gap-3 text-xs"><button className="link" onClick={() => setEditing(m)}>Edit</button><button className="text-muted hover:text-danger" onClick={async () => { await api.del(`/me/measurements/${m.id}`); qc.invalidateQueries({ queryKey: ['measurements'] }); }}>Delete</button></div></div>
              <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">{FIELDS.filter(([k]) => m[k]).map(([k, l]) => <div key={k}><dt className="text-muted">{l}</dt><dd>{m[k]} {m.unit}</dd></div>)}</dl>
            </div>
          ))}
        </div>
      )}
      {editing ? (
        <div className="card mt-4 space-y-3 p-5">
          <Input label="Profile name" value={editing.label ?? ''} onChange={(e) => setEditing({ ...editing, label: e.target.value })} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{FIELDS.map(([k, l]) => <Input key={k} label={`${l} (cm)`} type="number" inputMode="decimal" value={editing[k] ?? ''} error={errors[k]} onChange={(e) => setEditing({ ...editing, [k]: e.target.value })} />)}</div>
          <Textarea label="Notes" value={editing.notes ?? ''} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} />
          <div className="flex gap-2"><Button onClick={save}>Save</Button><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button></div>
        </div>
      ) : !!q.data?.measurements.length && <Button variant="secondary" className="mt-4" onClick={() => setEditing({ label: 'New profile' })}>Add another profile</Button>}
    </div>
  );
}

interface Quote { id: string; status: string; quotedPrice: number | null; quotedDays: number | null; sellerNote: string | null; message: string | null; createdAt: string; product: { title: string; slug: string }; seller: { businessName: string; slug: string }; cartItem: { id: string } | null; spec: { options?: { type: string; label: string }[] } }
function Quotes() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['quotes'], queryFn: () => api.get<{ quotes: Quote[] }>('/me/quotes') });
  const act = async (id: string, a: 'accept' | 'decline') => { try { await api.post(`/me/quotes/${id}/${a}`); toast.success(a === 'accept' ? 'Quote accepted and added to your cart' : 'Quote declined'); qc.invalidateQueries({ queryKey: ['quotes'] }); qc.invalidateQueries({ queryKey: ['cart'] }); } catch (e) { toast.error(e); } };
  if (q.isLoading) return <PageLoader />;
  if (!q.data?.quotes.length) return <EmptyState title="No quote requests" body="Design something in Loome Studio and ask a maker for a custom quote." action={<Link to="/studio" className="link">Open Studio</Link>} />;
  return (
    <div className="space-y-3">
      {q.data.quotes.map((x) => (
        <div key={x.id} className="card p-5 text-sm">
          <div className="flex flex-wrap justify-between gap-2"><p className="font-medium">{x.product.title} · <Link to={`/designers/${x.seller.slug}`} className="link">{x.seller.businessName}</Link></p><Badge tone={x.status === 'QUOTED' ? 'gold' : x.status === 'ACCEPTED' ? 'green' : x.status === 'DECLINED' ? 'red' : 'neutral'}>{titleCase(x.status)}</Badge></div>
          <p className="mt-1 text-xs text-muted">Requested {relative(x.createdAt)} · {(x.spec.options ?? []).map((o) => o.label).join(' · ') || 'Standard design'}</p>
          {x.quotedPrice != null && <p className="mt-2">Quote: <span className="font-semibold">{money(x.quotedPrice)}</span> · {x.quotedDays} days to make{x.sellerNote && <span className="block text-xs text-ink-2">“{x.sellerNote}”</span>}</p>}
          {x.status === 'QUOTED' && <div className="mt-3 flex gap-2"><Button size="sm" onClick={() => act(x.id, 'accept')}>Accept & add to cart</Button><Button size="sm" variant="ghost" onClick={() => act(x.id, 'decline')}>Decline</Button></div>}
        </div>
      ))}
    </div>
  );
}

function Payments() {
  const q = useQuery({ queryKey: ['payments'], queryFn: () => api.get<{ payments: { id: string; amount: number; status: string; method: string | null; refundedAmount: number; createdAt: string; orders: { id: string; orderNumber: string }[] }[] }>('/payments/history') });
  if (q.isLoading) return <PageLoader />;
  if (!q.data?.payments.length) return <EmptyState title="No payments yet" />;
  return (
    <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs text-muted"><tr><th className="py-2">Date</th><th>Orders</th><th>Method</th><th>Status</th><th className="text-right">Amount</th></tr></thead>
      <tbody className="divide-y divide-line">{q.data.payments.map((p) => <tr key={p.id}><td className="py-3">{date(p.createdAt)}</td><td>{p.orders.map((o) => <Link key={o.id} to={`/orders/${o.id}`} className="link mr-2">{o.orderNumber}</Link>)}</td><td className="uppercase">{p.method ?? '—'}</td><td><Badge tone={p.status === 'CAPTURED' ? 'green' : p.status === 'FAILED' ? 'red' : 'neutral'}>{titleCase(p.status)}</Badge></td><td className="text-right tabular-nums">{money(p.amount)}{p.refundedAmount > 0 && <span className="block text-xs text-sage">−{money(p.refundedAmount)} refunded</span>}</td></tr>)}</tbody></table></div>
  );
}

export function Security() {
  const toast = useToast();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const sessions = useQuery({ queryKey: ['sessions'], queryFn: () => api.get<{ sessions: { id: string; userAgent: string | null; ip: string | null; createdAt: string }[] }>('/auth/sessions') });
  const change = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.post('/auth/change-password', { currentPassword: cur, newPassword: next }); toast.success('Password updated'); setCur(''); setNext(''); setErrors({}); }
    catch (err) { if (err instanceof ApiError && err.details) setErrors(err.details as Record<string, string>); else toast.error(err); }
  };
  return (
    <div className="grid gap-10 md:grid-cols-2">
      <div className="md:col-span-2 max-w-xl"><TwoStepSettings /></div>
      <form onSubmit={change} className="space-y-3">
        <h2 className="text-xl">Change password</h2>
        <Input label="Current password" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" />
        <Input label="New password" type="password" value={next} onChange={(e) => setNext(e.target.value)} error={errors.newPassword} autoComplete="new-password" hint="At least 8 characters with a letter and a number." />
        <Button>Update password</Button>
      </form>
      <div>
        <h2 className="text-xl">Active sessions</h2>
        <ul className="mt-3 space-y-2 text-sm">{sessions.data?.sessions.map((s) => <li key={s.id} className="rounded-xl border border-line p-3"><p className="truncate">{s.userAgent ?? 'Unknown device'}</p><p className="text-xs text-muted">{s.ip} · signed in {relative(s.createdAt)}</p></li>)}</ul>
        <Button variant="secondary" size="sm" className="mt-3" onClick={async () => { await api.post('/auth/sessions/revoke-all'); toast.success('Signed out of other sessions. You will need to sign in again soon.'); sessions.refetch(); }}>Sign out everywhere</Button>
      </div>
    </div>
  );
}

/** The same security tab, as a page inside the seller and admin dashboards. */
export function SecurityPage() {
  useSeo('Sign-in security');
  return (
    <div>
      <h1 className="text-3xl">Sign-in security</h1>
      <div className="mt-8"><Security /></div>
    </div>
  );
}
