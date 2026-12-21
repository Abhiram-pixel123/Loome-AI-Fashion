import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Ruler, Truck } from 'lucide-react';
import { api } from '../lib/api';
import { date, dateTime, money, titleCase } from '../lib/format';
import type { OrderDetail as OD, OrderStatus } from '../types';
import { useAuth } from '../auth/AuthContext';
import { ProductImage } from '../components/ProductImage';
import { OrderTimeline, STATUS_TONE } from '../components/OrderTimeline';
import { Badge, Modal, StarInput } from '../components/ui/Misc';
import { Button } from '../components/ui/Button';
import { Input, Select, Textarea } from '../components/ui/Field';
import { ErrorState, PageLoader } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { ChatModal } from '../components/ChatModal';

const LABEL: Record<OrderStatus, string> = {
  PLACED: 'Placed', PAYMENT_CONFIRMED: 'Payment confirmed', SELLER_ACCEPTED: 'Accept order', REJECTED: 'Decline order', MATERIAL_PREPARATION: 'Start material preparation',
  CUTTING: 'Move to cutting', STITCHING: 'Move to stitching', EMBROIDERY: 'Move to embroidery / printing', QUALITY_CHECK: 'Move to quality check', PACKAGING: 'Move to packaging',
  SHIPPED: 'Mark as shipped', DELIVERED: 'Mark as delivered', CANCELLED: 'Cancel',
};

/** One order page for all three roles; actions shown depend on role (and are enforced by the API). */
export default function OrderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const role = user!.role;
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['order', id], queryFn: () => api.get<{ order: OD }>(`/orders/${id}`) });
  const [modal, setModal] = useState<null | 'cancel' | 'review' | 'dispute' | 'status' | 'respond' | 'refund'>(null);
  const [target, setTarget] = useState<OrderStatus | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [rating, setRating] = useState(5);
  const [reviewProduct, setReviewProduct] = useState('');
  const [busy, setBusy] = useState(false);
  const [chat, setChat] = useState(false);

  if (q.isLoading) return <PageLoader />;
  if (q.error) return <div className="mx-auto max-w-3xl p-6"><ErrorState error={q.error} retry={q.refetch} /></div>;
  const o = q.data!.order;
  const refresh = () => { qc.invalidateQueries({ queryKey: ['order', id] }); qc.invalidateQueries({ queryKey: ['orders'] }); qc.invalidateQueries({ queryKey: ['seller'] }); };
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); toast.success(ok); setModal(null); setForm({}); refresh(); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  const openDispute = o.disputes.find((d) => ['OPEN', 'SELLER_RESPONDED', 'UNDER_REVIEW'].includes(d.status));
  const unreviewed = o.items.filter((i) => !o.reviews.some((r) => r.productId === i.productId));
  const back = role === 'SELLER' ? '/seller/orders' : role === 'ADMIN' ? '/admin/orders' : '/orders';

  return (
    <div className={role === 'CUSTOMER' ? 'mx-auto max-w-6xl px-4 py-10 sm:px-6' : ''}>
      <Link to={back} className="text-xs text-muted hover:text-ink">← All orders</Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl">Order {o.orderNumber}</h1>
          <p className="mt-1 text-sm text-muted">Placed {dateTime(o.createdAt)} · {role === 'CUSTOMER' ? o.seller.businessName : `Customer: ${o.customer.name}`}</p>
        </div>
        <Badge tone={STATUS_TONE[o.status]} className="text-xs">{o.statusLabel}</Badge>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {role === 'SELLER' && o.allowedTransitions.length > 0 && (
            <section className="card border-gold/40 bg-gold-soft/20 p-5">
              <p className="text-sm font-medium">Update production</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {o.allowedTransitions.map((s) => (
                  <Button key={s} size="sm" variant={s === 'REJECTED' ? 'secondary' : 'primary'} onClick={() => { setTarget(s); setModal('status'); }}>{LABEL[s]}</Button>
                ))}
              </div>
            </section>
          )}

          <section className="card p-5">
            <h2 className="text-lg">Items</h2>
            <ul className="mt-3 divide-y divide-line">
              {o.items.map((i) => (
                <li key={i.id} className="flex gap-4 py-4">
                  <div className="aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-xl"><ProductImage url={i.imageUrl} alt={i.title} /></div>
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="flex justify-between gap-2"><p className="font-medium">{i.title}</p><p className="tabular-nums">{money(i.lineTotal)}</p></div>
                    <p className="text-xs text-muted">Qty {i.quantity} · {money(i.unitPrice)} each{i.size ? ` · Size ${i.size}` : ''}</p>
                    {i.customizations.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{i.customizations.map((c) => <Badge key={c.id}>{titleCase(c.type)}: {c.label}</Badge>)}</div>}
                    {i.notes && <p className="mt-2 text-xs text-ink-2">Note: {i.notes}</p>}
                    {i.measurementSnapshot && (
                      <details className="mt-2 text-xs">
                        <summary className="flex cursor-pointer items-center gap-1 text-ink-2"><Ruler className="h-3.5 w-3.5" />Measurements ({i.measurementSnapshot.unit ?? 'cm'}) · private</summary>
                        <dl className="mt-2 grid grid-cols-3 gap-2">{Object.entries(i.measurementSnapshot).filter(([k, v]) => v && !['label', 'unit', 'notes'].includes(k)).map(([k, v]) => <div key={k}><dt className="text-muted">{titleCase(k.replace(/([A-Z])/g, ' $1'))}</dt><dd>{v}</dd></div>)}</dl>
                      </details>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {o.disputes.length > 0 && (
            <section className="card p-5">
              <h2 className="text-lg">Requests & disputes</h2>
              {o.disputes.map((d) => (
                <div key={d.id} className="mt-3 rounded-xl border border-line p-4 text-sm">
                  <div className="flex justify-between"><p className="font-medium">{titleCase(d.type)}: {d.reason}</p><Badge tone={d.status === 'RESOLVED' ? 'green' : d.status === 'REJECTED' ? 'red' : 'amber'}>{titleCase(d.status)}</Badge></div>
                  <p className="mt-1 text-ink-2">{d.description}</p>
                  {d.sellerResponse && <p className="mt-2 rounded-lg bg-paper-2 p-2 text-xs"><span className="font-medium">Designer:</span> {d.sellerResponse}</p>}
                  {d.resolution && <p className="mt-2 rounded-lg bg-sage/10 p-2 text-xs"><span className="font-medium">LOOME decision ({titleCase(d.resolution)}):</span> {d.resolutionNote}</p>}
                  {d.evidence.map((e) => <p key={e.id} className="mt-1 text-xs text-muted">Evidence: {e.note}</p>)}
                  {role === 'SELLER' && d.status === 'OPEN' && <Button size="sm" className="mt-3" onClick={() => setModal('respond')}>Respond</Button>}
                </div>
              ))}
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="card p-5">
            <h2 className="mb-4 text-lg">Tracking</h2>
            <OrderTimeline order={o} />
            {o.estimatedDeliveryDate && !['DELIVERED', 'CANCELLED', 'REJECTED'].includes(o.status) && <p className="mt-4 flex items-center gap-2 rounded-xl bg-paper-2 p-3 text-xs"><Truck className="h-4 w-4" />Estimated delivery by {date(o.estimatedDeliveryDate)}</p>}
          </section>

          <section className="card space-y-2 p-5 text-sm">
            <h2 className="text-lg">Payment</h2>
            <div className="flex justify-between"><span className="text-muted">Subtotal</span><span>{money(o.subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-muted">Shipping</span><span>{o.shippingFee ? money(o.shippingFee) : 'Free'}</span></div>
            <div className="flex justify-between border-t border-line pt-2 font-medium"><span>Total</span><span>{money(o.total)}</span></div>
            {o.commissionAmount != null && (
              <>
                <div className="flex justify-between text-xs"><span className="text-muted">Platform commission ({Number(o.commissionRate)}%)</span><span>−{money(o.commissionAmount)}</span></div>
                <div className="flex justify-between text-xs"><span className="text-muted">Seller earning</span><span>{money(o.sellerEarning)}</span></div>
              </>
            )}
            {o.payment && <p className="pt-1 text-xs text-muted">{titleCase(o.payment.status)}{o.payment.method ? ` · ${o.payment.method.toUpperCase()}` : ''}</p>}
            {o.refunds.map((r) => <p key={r.id} className="text-xs text-sage">Refund {titleCase(r.status)}: {money(r.amount)} · {r.reason}</p>)}
          </section>

          <section className="card p-5 text-sm">
            <h2 className="text-lg">Delivery address</h2>
            <p className="mt-2">{o.shippingAddress.fullName}</p>
            <p className="text-ink-2">{o.shippingAddress.line1}{o.shippingAddress.line2 ? `, ${o.shippingAddress.line2}` : ''}</p>
            <p className="text-ink-2">{o.shippingAddress.city}, {o.shippingAddress.state} {o.shippingAddress.postalCode}</p>
            {role !== 'CUSTOMER' && <p className="text-xs text-muted">{o.shippingAddress.phone}</p>}
          </section>

          {role === 'CUSTOMER' && (
            <section className="flex flex-col gap-2">
              <Button variant="secondary" onClick={() => setChat(true)}><MessageCircle className="h-4 w-4" />Message {o.seller.businessName}</Button>
              {o.status === 'SHIPPED' && <Button onClick={() => act(() => api.post(`/orders/${o.id}/confirm-delivery`), 'Thanks! Delivery confirmed.')} loading={busy}>I've received my order</Button>}
              {o.status === 'DELIVERED' && unreviewed.length > 0 && <Button onClick={() => { setReviewProduct(unreviewed[0].productId); setModal('review'); }}>Write a review</Button>}
              {['SHIPPED', 'DELIVERED'].includes(o.status) && !openDispute && <Button variant="ghost" onClick={() => setModal('dispute')}>Request alteration, return or refund</Button>}
              {['PLACED', 'PAYMENT_CONFIRMED'].includes(o.status) && <Button variant="ghost" onClick={() => setModal('cancel')}>Cancel order</Button>}
            </section>
          )}
          {role === 'ADMIN' && (
            <section className="flex flex-col gap-2">
              {!['DELIVERED', 'CANCELLED', 'REJECTED'].includes(o.status) && <Button variant="secondary" onClick={() => setModal('cancel')}>Cancel order (admin)</Button>}
              {o.payment && ['CAPTURED', 'PARTIALLY_REFUNDED'].includes(o.payment.status) && <Button variant="secondary" onClick={() => setModal('refund')}>Issue refund</Button>}
            </section>
          )}
        </aside>
      </div>

      <Modal open={modal === 'status'} onClose={() => setModal(null)} title={target ? LABEL[target] : ''}>
        <div className="space-y-3">
          {target === 'SHIPPED' && <div className="grid grid-cols-2 gap-3"><Input label="Courier" value={form.carrier ?? ''} onChange={(e) => setForm({ ...form, carrier: e.target.value })} /><Input label="Tracking number" value={form.tracking ?? ''} onChange={(e) => setForm({ ...form, tracking: e.target.value })} /></div>}
          <Textarea label={target === 'REJECTED' ? 'Reason (shown to the customer)' : 'Note for the customer (optional)'} value={form.note ?? ''} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={300} />
          {target === 'REJECTED' && <p className="text-xs text-muted">Declining refunds the customer in full automatically.</p>}
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button>
            <Button loading={busy} onClick={() => act(() => api.post(`/orders/${o.id}/status`, { status: target, note: form.note || undefined, trackingCarrier: form.carrier, trackingNumber: form.tracking }), 'Order updated')}>Confirm</Button></div>
        </div>
      </Modal>

      <Modal open={modal === 'cancel'} onClose={() => setModal(null)} title="Cancel this order?">
        <Textarea label="Reason" value={form.reason ?? ''} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
        {o.payment?.status === 'CAPTURED' && <p className="mt-2 text-xs text-muted">A full refund of {money(o.total)} will be issued to the original payment method.</p>}
        <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => setModal(null)}>Keep order</Button><Button variant="danger" loading={busy} disabled={(form.reason ?? '').length < 3} onClick={() => act(() => api.post(`/orders/${o.id}/cancel`, { reason: form.reason }), 'Order cancelled')}>Cancel order</Button></div>
      </Modal>

      <Modal open={modal === 'refund'} onClose={() => setModal(null)} title="Issue refund">
        <div className="space-y-3">
          <Input label="Amount (₹), leave empty for full remaining amount" type="number" value={form.amount ?? ''} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <Textarea label="Reason" value={form.reason ?? ''} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          <div className="flex justify-end"><Button loading={busy} disabled={(form.reason ?? '').length < 3} onClick={() => act(() => api.post(`/admin/orders/${o.id}/refund`, { amount: form.amount ? Number(form.amount) : undefined, reason: form.reason }), 'Refund processed')}>Refund</Button></div>
        </div>
      </Modal>

      <Modal open={modal === 'review'} onClose={() => setModal(null)} title="Write a review">
        <div className="space-y-4">
          {unreviewed.length > 1 && <Select label="Item" value={reviewProduct} onChange={(e) => setReviewProduct(e.target.value)}>{unreviewed.map((i) => <option key={i.productId} value={i.productId}>{i.title}</option>)}</Select>}
          <StarInput value={rating} onChange={setRating} />
          <Textarea label="Your review (optional)" value={form.text ?? ''} onChange={(e) => setForm({ ...form, text: e.target.value })} maxLength={1500} />
          <div className="flex justify-end"><Button loading={busy} onClick={() => act(() => api.post(`/orders/${o.id}/reviews`, { productId: reviewProduct, rating, text: form.text || undefined }), 'Thanks for your review')}>Submit review</Button></div>
        </div>
      </Modal>

      <Modal open={modal === 'dispute'} onClose={() => setModal(null)} title="Request help with this order">
        <div className="space-y-3">
          <Select label="What do you need?" value={form.type ?? 'ALTERATION'} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            <option value="ALTERATION">Alteration</option><option value="REPRODUCTION">Remake / reproduction</option><option value="REFUND">Refund</option><option value="RETURN">Return (ready-made items)</option><option value="OTHER">Something else</option>
          </Select>
          <Input label="Short reason" value={form.reason ?? ''} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="e.g. Sleeves too long" />
          <Textarea label="Describe the issue" value={form.description ?? ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <p className="text-xs text-muted">The designer responds first. If you can't agree, LOOME reviews the evidence and decides. Custom-made items are not returnable but can be altered or remade.</p>
          <div className="flex justify-end"><Button loading={busy} onClick={() => act(() => api.post(`/orders/${o.id}/disputes`, { type: form.type ?? 'ALTERATION', reason: form.reason, description: form.description }), 'Request submitted')}>Submit request</Button></div>
        </div>
      </Modal>

      <Modal open={modal === 'respond'} onClose={() => setModal(null)} title="Respond to customer request">
        <Textarea label="Your response" value={form.response ?? ''} onChange={(e) => setForm({ ...form, response: e.target.value })} />
        <div className="mt-4 flex justify-end"><Button loading={busy} onClick={() => act(() => api.post(`/orders/${o.id}/disputes/${openDispute!.id}/respond`, { response: form.response }), 'Response sent')}>Send response</Button></div>
      </Modal>

      {role === 'CUSTOMER' && <ChatModal open={chat} onClose={() => setChat(false)} sellerId={o.seller.id} sellerName={o.seller.businessName} orderId={o.id} preset={`Hi, about order ${o.orderNumber}: `} />}
    </div>
  );
}
