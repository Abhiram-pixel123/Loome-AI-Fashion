import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Landmark, Lock, Smartphone, AlertTriangle, MailWarning } from 'lucide-react';
import clsx from 'clsx';
import { api, ApiError } from '../lib/api';
import { money } from '../lib/format';
import type { Address, Cart } from '../types';
import { useAuth } from '../auth/AuthContext';
import { useSeo } from '../hooks/useSeo';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Misc';
import { EmptyState, ErrorState, PageLoader } from '../components/ui/States';
import { AddressForm } from '../components/AddressForm';
import { useToast } from '../components/ui/Toast';
import { JourneyStrip } from '../components/Journey';

interface CheckoutResp { paymentId: string; providerOrderId: string; amount: number; provider: 'mock' | 'razorpay'; publicKey: string; orders: { id: string; orderNumber: string }[] }
type Method = 'upi' | 'card' | 'netbanking';

declare global { interface Window { Razorpay?: new (o: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: { error?: { description?: string } }) => void) => void } } }

function loadRazorpay() {
  return new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export default function Checkout() {
  useSeo('Checkout');
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const cart = useQuery({ queryKey: ['cart'], queryFn: () => api.get<Cart>('/me/cart') });
  const addrs = useQuery({ queryKey: ['addresses'], queryFn: () => api.get<{ addresses: Address[] }>('/me/addresses') });
  const [addressId, setAddressId] = useState<string>('');
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [gateway, setGateway] = useState<CheckoutResp | null>(null);
  const [capacity, setCapacity] = useState<{ message: string; alternatives: { id: string; businessName: string; slug: string; city: string }[] } | null>(null);
  // One idempotency key per checkout attempt: double-clicks reuse the same payment.
  const [idemKey, setIdemKey] = useState(() => crypto.randomUUID());
  const selected = addressId || addrs.data?.addresses.find((a) => a.isDefault)?.id || addrs.data?.addresses[0]?.id || '';

  const groups = useMemo(() => {
    const m = new Map<string, Cart['lines']>();
    for (const l of cart.data?.lines ?? []) m.set(l.product.seller.businessName, [...(m.get(l.product.seller.businessName) ?? []), l]);
    return [...m.entries()];
  }, [cart.data]);

  if (cart.isLoading || addrs.isLoading) return <PageLoader />;
  if (cart.error) return <div className="mx-auto max-w-3xl p-6"><ErrorState error={cart.error} retry={cart.refetch} /></div>;
  if (!cart.data?.lines.length) return <div className="mx-auto max-w-3xl p-6"><EmptyState title="Nothing to check out" action={<Link to="/marketplace" className="link">Browse the marketplace</Link>} /></div>;

  const finish = async (providerOrderId: string, providerPaymentId: string, signature: string, method?: Method) => {
    try {
      await api.post('/payments/verify', { providerOrderId, providerPaymentId, signature, method });
      qc.invalidateQueries({ queryKey: ['cart'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      toast.success('Payment verified. Your order is confirmed.');
      nav('/orders?placed=1');
    } catch (e) { toast.error(e); setIdemKey(crypto.randomUUID()); }
  };

  const pay = async () => {
    if (!selected) return toast.error('Add a delivery address first.');
    setBusy(true);
    setCapacity(null);
    try {
      const co = await api.post<CheckoutResp>('/payments/checkout', { addressId: selected, idempotencyKey: idemKey });
      if (co.provider === 'mock') return setGateway(co);
      if (!(await loadRazorpay()) || !window.Razorpay) throw new Error('Could not load the payment gateway. Check your connection.');
      const rzp = new window.Razorpay({
        key: co.publicKey, order_id: co.providerOrderId, amount: co.amount, currency: 'INR', name: 'LOOME',
        description: `${co.orders.length} order(s)`, prefill: { name: user?.name, email: user?.email }, theme: { color: '#1A1714' },
        handler: (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => finish(r.razorpay_order_id, r.razorpay_payment_id, r.razorpay_signature),
      });
      rzp.on('payment.failed', async (r) => {
        await api.post(`/payments/${co.paymentId}/fail`, { reason: r.error?.description ?? 'Payment failed' }).catch(() => null);
        setIdemKey(crypto.randomUUID());
        toast.error('Payment failed. You have not been charged; you can try again.');
      });
      rzp.open();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.details?.alternatives) setCapacity({ message: e.message, alternatives: e.details.alternatives as never });
      else toast.error(e);
    } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl">Checkout</h1>
      <div className="mt-3"><JourneyStrip active="Pay" compact /></div>
      {user && !user.emailVerified && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <MailWarning className="mt-0.5 h-4 w-4 shrink-0" />
          <div>Please verify your email before paying. <button className="underline" onClick={async () => { const r = await api.post<{ devVerificationUrl?: string }>('/auth/resend-verification'); toast.success('Verification email sent'); if (r.devVerificationUrl) window.location.href = r.devVerificationUrl; }}>Resend verification</button></div>
        </div>
      )}
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px]">
        <div className="space-y-8">
          <section>
            <h2 className="text-xl">Delivery address</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {addrs.data?.addresses.map((a) => (
                <label key={a.id} className={clsx('cursor-pointer rounded-2xl border p-4 text-sm transition', selected === a.id ? 'border-ink bg-white shadow-soft' : 'border-line bg-white/50 hover:border-ink/30')}>
                  <input type="radio" name="address" className="sr-only" checked={selected === a.id} onChange={() => setAddressId(a.id)} />
                  <p className="font-medium">{a.fullName} <span className="ml-1 text-xs font-normal text-muted">{a.label}</span></p>
                  <p className="mt-1 text-ink-2">{a.line1}{a.line2 ? `, ${a.line2}` : ''}</p>
                  <p className="text-ink-2">{a.city}, {a.state} {a.postalCode}</p>
                  <p className="mt-1 text-xs text-muted">{a.phone}</p>
                </label>
              ))}
            </div>
            {adding || !addrs.data?.addresses.length ? (
              <div className="card mt-4 p-5"><AddressForm onSaved={(a) => { qc.invalidateQueries({ queryKey: ['addresses'] }); setAddressId(a.id); setAdding(false); }} onCancel={addrs.data?.addresses.length ? () => setAdding(false) : undefined} /></div>
            ) : <Button variant="ghost" size="sm" className="mt-3" onClick={() => setAdding(true)}>+ Add a new address</Button>}
          </section>

          <section>
            <h2 className="text-xl">Review your orders</h2>
            <div className="mt-4 space-y-4">
              {groups.map(([seller, lines]) => (
                <div key={seller} className="card p-5">
                  <p className="text-sm font-medium">{seller}</p>
                  <ul className="mt-2 divide-y divide-line text-sm">
                    {lines.map((l) => <li key={l.id} className="flex justify-between py-2"><span className="text-ink-2">{l.product.title} × {l.quantity}{l.selected.length ? <span className="block text-xs text-muted">{l.selected.map((s) => s.label).join(' · ')}</span> : null}</span><span className="tabular-nums">{money(l.lineTotal)}</span></li>)}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="card h-fit p-6 lg:sticky lg:top-24">
          <h2 className="text-xl">Payment</h2>
          <div className="mt-4 flex justify-between text-sm"><span className="text-muted">Items</span><span className="tabular-nums">{money(cart.data.subtotal)}</span></div>
          <div className="mt-1 flex justify-between text-sm"><span className="text-muted">Shipping</span><span>Calculated by LOOME</span></div>
          <div className="mt-4 flex justify-between border-t border-line pt-4"><span>Total</span><span className="font-display text-2xl tabular-nums">{money(cart.data.subtotal)}<span className="text-sm">+</span></span></div>
          <div className="mt-5 flex gap-2 text-xs text-muted"><Smartphone className="h-4 w-4" />UPI<CreditCard className="ml-2 h-4 w-4" />Cards<Landmark className="ml-2 h-4 w-4" />Net banking</div>
          {capacity && (
            <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="flex items-center gap-1.5 font-medium"><AlertTriangle className="h-3.5 w-3.5" />{capacity.message}</p>
              {capacity.alternatives.length > 0 && <p className="mt-1">Try: {capacity.alternatives.map((a, i) => <span key={a.id}>{i > 0 && ', '}<Link className="underline" to={`/designers/${a.slug}`}>{a.businessName}</Link></span>)}</p>}
            </div>
          )}
          <Button size="lg" className="mt-5 w-full" onClick={pay} loading={busy} disabled={!user?.emailVerified}><Lock className="h-4 w-4" />Pay securely</Button>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">You pay through the payment gateway. LOOME never sees or stores your card details, and confirms your order only after verifying the payment on its server.</p>
        </aside>
      </div>
      {gateway && <MockGateway co={gateway} onClose={() => { setGateway(null); setIdemKey(crypto.randomUUID()); }} onSuccess={finish} />}
    </div>
  );
}

/** DEVELOPMENT ONLY: stands in for Razorpay Checkout when PAYMENT_PROVIDER=mock. */
function MockGateway({ co, onClose, onSuccess }: { co: CheckoutResp; onClose: () => void; onSuccess: (o: string, p: string, s: string, m: Method) => Promise<void> }) {
  const [method, setMethod] = useState<Method>('upi');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const run = async (outcome: 'success' | 'failure') => {
    setBusy(true);
    try {
      const r = await api.post<{ ok: boolean; providerPaymentId?: string; signature?: string }>('/payments/mock/complete', { providerOrderId: co.providerOrderId, method, outcome });
      if (!r.ok) { toast.error('Payment failed (simulated). Your cart is unchanged; try again.'); onClose(); return; }
      await onSuccess(co.providerOrderId, r.providerPaymentId!, r.signature!, method);
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="Simulated payment gateway">
      <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Development mode: no real money moves. Configure Razorpay keys in the server .env to use the real gateway.</p>
      <p className="mt-4 text-sm text-muted">Amount</p>
      <p className="font-display text-3xl">{money(co.amount)}</p>
      <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Payment method">
        {([['upi', 'UPI', Smartphone], ['card', 'Card', CreditCard], ['netbanking', 'Net banking', Landmark]] as const).map(([v, l, I]) => (
          <button key={v} role="radio" aria-checked={method === v} onClick={() => setMethod(v)} className={clsx('flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs', method === v ? 'border-ink bg-white' : 'border-line')}><I className="h-5 w-5" />{l}</button>
        ))}
      </div>
      <div className="mt-6 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => run('failure')} disabled={busy}>Simulate failure</Button>
        <Button onClick={() => run('success')} loading={busy}>Simulate success</Button>
      </div>
    </Modal>
  );
}
