import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, qs } from '../../lib/api';
import { date, money, relative, titleCase } from '../../lib/format';
import type { OrderStatus } from '../../types';
import { Badge, Modal, Stars, Tabs } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/Field';
import { EmptyState, PageLoader } from '../../components/ui/States';
import { Card, Table, Td } from '../../components/Charts';
import { ProductImage } from '../../components/ProductImage';
import { STATUS_TONE } from '../../components/OrderTimeline';
import { useToast } from '../../components/ui/Toast';

function useAct() {
  const qc = useQueryClient();
  const toast = useToast();
  return async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast.success(ok); qc.invalidateQueries({ queryKey: ['admin'] }); return true; } catch (e) { toast.error(e); return false; } };
}

interface P { id: string; title: string; slug: string; status: string; basePrice: number; isFeatured: boolean; moderationNote: string | null; createdAt: string; seller: { businessName: string }; category: { name: string }; images: { url: string }[] }
export function AdminProducts() {
  const [tab, setTab] = useState<'products' | 'categories'>('products');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [remove, setRemove] = useState<P | null>(null);
  const [reason, setReason] = useState('');
  const act = useAct();
  const q = useQuery({ queryKey: ['admin', 'products', search, status], queryFn: () => api.get<{ products: P[] }>(`/admin/products${qs({ q: search, status })}`), enabled: tab === 'products' });
  return (
    <div>
      <h1 className="mb-4 text-3xl">Products & categories</h1>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'products', label: 'Listings' }, { value: 'categories', label: 'Categories' }]} />
      <div className="mt-6">
        {tab === 'categories' ? <Categories /> : (
          <>
            <div className="mb-4 flex flex-wrap gap-3"><Input aria-label="Search" placeholder="Search listings" value={search} onChange={(e) => setSearch(e.target.value)} className="w-72" /><Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="w-44"><option value="">Live & drafts</option><option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="REMOVED">Removed</option></Select></div>
            {q.isLoading ? <PageLoader /> : (
              <Table head={['Listing', 'Seller', 'Category', 'Price', 'Status', '']} empty={!q.data?.products.length}>
                {q.data?.products.map((p) => (
                  <tr key={p.id}>
                    <Td><div className="flex items-center gap-3"><div className="h-12 w-9 overflow-hidden rounded-lg"><ProductImage url={p.images[0]?.url} alt="" /></div><div><p className="font-medium">{p.title}</p><p className="text-xs text-muted">{relative(p.createdAt)}</p></div></div></Td>
                    <Td>{p.seller.businessName}</Td><Td>{p.category.name}</Td><Td className="tabular-nums">{money(p.basePrice)}</Td>
                    <Td><Badge tone={p.status === 'ACTIVE' ? 'green' : p.status === 'REMOVED' ? 'red' : 'neutral'}>{titleCase(p.status)}</Badge>{p.isFeatured && <Badge tone="gold" className="ml-1">Featured</Badge>}{p.moderationNote && <p className="mt-1 text-[11px] text-muted">{p.moderationNote}</p>}</Td>
                    <Td><div className="flex justify-end gap-3 text-xs">
                      {p.status === 'ACTIVE' && <a href={`/products/${p.slug}`} target="_blank" rel="noreferrer" className="link">View</a>}
                      <button className="link" onClick={() => act(() => api.post(`/admin/products/${p.id}/feature`, { featured: !p.isFeatured }), p.isFeatured ? 'Unfeatured' : 'Featured')}>{p.isFeatured ? 'Unfeature' : 'Feature'}</button>
                      {p.status === 'REMOVED' ? <button className="link" onClick={() => act(() => api.post(`/admin/products/${p.id}/restore`), 'Listing restored')}>Restore</button> : <button className="text-danger" onClick={() => setRemove(p)}>Remove</button>}
                    </div></Td>
                  </tr>
                ))}
              </Table>
            )}
          </>
        )}
      </div>
      <Modal open={!!remove} onClose={() => setRemove(null)} title={`Remove "${remove?.title}"?`}>
        <Textarea label="Reason (sent to the seller)" value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="mt-4 flex justify-end"><Button variant="danger" disabled={reason.length < 3} onClick={async () => { if (await act(() => api.post(`/admin/products/${remove!.id}/remove`, { reason }), 'Listing removed')) { setRemove(null); setReason(''); } }}>Remove listing</Button></div>
      </Modal>
    </div>
  );
}

function Categories() {
  const q = useQuery({ queryKey: ['admin', 'categories'], queryFn: () => api.get<{ categories: { id: string; name: string; slug: string; isActive: boolean; _count: { products: number } }[] }>('/admin/categories') });
  const [name, setName] = useState('');
  const act = useAct();
  return (
    <div className="max-w-2xl">
      <form className="mb-4 flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await act(() => api.post('/admin/categories', { name }), 'Category added')) setName(''); }}><Input aria-label="New category" placeholder="New category name" value={name} onChange={(e) => setName(e.target.value)} /><Button disabled={name.trim().length < 2}>Add</Button></form>
      <Table head={['Category', 'Products', 'Status', '']}>
        {q.data?.categories.map((c) => <tr key={c.id}><Td className="font-medium">{c.name}</Td><Td>{c._count.products}</Td><Td><Badge tone={c.isActive ? 'green' : 'neutral'}>{c.isActive ? 'Active' : 'Hidden'}</Badge></Td><Td className="text-right"><button className="link text-xs" onClick={() => act(() => api.patch(`/admin/categories/${c.id}`, { isActive: !c.isActive }), 'Category updated')}>{c.isActive ? 'Hide' : 'Show'}</button></Td></tr>)}
      </Table>
    </div>
  );
}

interface AO { id: string; orderNumber: string; status: OrderStatus; statusLabel: string; total: number; commissionAmount: number; createdAt: string; customer: { name: string }; seller: { businessName: string }; payment: { status: string } | null }
export function AdminOrders() {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const q = useQuery({ queryKey: ['admin', 'orders', status, search], queryFn: () => api.get<{ items: AO[]; total: number }>(`/admin/orders${qs({ status, q: search, pageSize: 50 })}`) });
  return (
    <div>
      <h1 className="mb-4 text-3xl">Orders</h1>
      <Tabs value={status} onChange={setStatus} tabs={[{ value: '', label: 'All' }, { value: 'PAYMENT_CONFIRMED', label: 'Awaiting seller' }, { value: 'active', label: 'In production' }, { value: 'SHIPPED', label: 'Shipped' }, { value: 'DELIVERED', label: 'Delivered' }, { value: 'CANCELLED', label: 'Cancelled' }, { value: 'REJECTED', label: 'Declined' }]} />
      <Input aria-label="Search order number" placeholder="Search order number" value={search} onChange={(e) => setSearch(e.target.value)} className="mt-4 w-72" />
      <div className="mt-4">
        {q.isLoading ? <PageLoader /> : (
          <Table head={['Order', 'Customer', 'Seller', 'Status', 'Payment', 'Total', 'Commission']} empty={!q.data?.items.length}>
            {q.data?.items.map((o) => <tr key={o.id}><Td><Link to={`/admin/orders/${o.id}`} className="font-medium hover:underline">{o.orderNumber}</Link><p className="text-xs text-muted">{date(o.createdAt)}</p></Td><Td>{o.customer.name}</Td><Td>{o.seller.businessName}</Td><Td><Badge tone={STATUS_TONE[o.status]}>{o.statusLabel}</Badge></Td><Td className="text-xs">{o.payment ? titleCase(o.payment.status) : '—'}</Td><Td className="tabular-nums">{money(o.total)}</Td><Td className="tabular-nums text-muted">{money(o.commissionAmount)}</Td></tr>)}
          </Table>
        )}
      </div>
    </div>
  );
}

export function AdminPayments() {
  const [status, setStatus] = useState('');
  const q = useQuery({ queryKey: ['admin', 'payments', status], queryFn: () => api.get<{ payments: { id: string; provider: string; providerOrderId: string; providerPaymentId: string | null; amount: number; refundedAmount: number; status: string; method: string | null; failureReason: string | null; createdAt: string; user: { name: string }; orders: { id: string; orderNumber: string }[] }[] }>(`/admin/payments${qs({ status })}`) });
  return (
    <div>
      <h1 className="mb-4 text-3xl">Transactions</h1>
      <Tabs value={status} onChange={setStatus} tabs={[{ value: '', label: 'All' }, { value: 'CAPTURED', label: 'Captured' }, { value: 'CREATED', label: 'Pending' }, { value: 'FAILED', label: 'Failed' }, { value: 'REFUNDED', label: 'Refunded' }, { value: 'PARTIALLY_REFUNDED', label: 'Partly refunded' }]} />
      <div className="mt-6">
        {q.isLoading ? <PageLoader /> : (
          <Table head={['Date', 'Customer', 'Gateway reference', 'Orders', 'Method', 'Status', 'Amount']} empty={!q.data?.payments.length}>
            {q.data?.payments.map((p) => <tr key={p.id}><Td className="text-xs">{date(p.createdAt)}</Td><Td>{p.user.name}</Td><Td className="font-mono text-[11px] text-muted">{p.provider} · {p.providerPaymentId ?? p.providerOrderId}</Td><Td className="text-xs">{p.orders.map((o) => <Link key={o.id} to={`/admin/orders/${o.id}`} className="link mr-1">{o.orderNumber}</Link>)}</Td><Td className="uppercase text-xs">{p.method ?? '—'}</Td><Td><Badge tone={p.status === 'CAPTURED' ? 'green' : p.status === 'FAILED' ? 'red' : 'neutral'}>{titleCase(p.status)}</Badge>{p.failureReason && <p className="text-[11px] text-muted">{p.failureReason}</p>}</Td><Td className="tabular-nums">{money(p.amount)}{p.refundedAmount > 0 && <p className="text-[11px] text-sage">−{money(p.refundedAmount)}</p>}</Td></tr>)}
          </Table>
        )}
      </div>
    </div>
  );
}

export function AdminRefunds() {
  const [tab, setTab] = useState<'refunds' | 'settlements'>('refunds');
  const [status, setStatus] = useState('ELIGIBLE');
  const [pay, setPay] = useState<string | null>(null);
  const [ref, setRef] = useState('');
  const act = useAct();
  const r = useQuery({ queryKey: ['admin', 'refunds'], queryFn: () => api.get<{ refunds: { id: string; amount: number; status: string; reason: string; createdAt: string; providerRefundId: string | null; order: { id: string; orderNumber: string } }[] }>('/admin/refunds'), enabled: tab === 'refunds' });
  const s = useQuery({ queryKey: ['admin', 'settlements', status], queryFn: () => api.get<{ settlements: { id: string; grossAmount: number; commissionAmount: number; netAmount: number; status: string; eligibleAt: string | null; paidAt: string | null; reference: string | null; seller: { businessName: string }; order: { orderNumber: string } }[] }>(`/admin/settlements${qs({ status })}`), enabled: tab === 'settlements' });
  return (
    <div>
      <h1 className="mb-4 text-3xl">Refunds & settlements</h1>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'refunds', label: 'Refunds' }, { value: 'settlements', label: 'Seller settlements' }]} />
      <div className="mt-6">
        {tab === 'refunds' ? (
          <Table head={['Date', 'Order', 'Reason', 'Gateway ref', 'Status', 'Amount']} empty={!r.data?.refunds.length}>
            {r.data?.refunds.map((x) => <tr key={x.id}><Td className="text-xs">{date(x.createdAt)}</Td><Td><Link to={`/admin/orders/${x.order.id}`} className="link">{x.order.orderNumber}</Link></Td><Td className="max-w-72 truncate">{x.reason}</Td><Td className="font-mono text-[11px] text-muted">{x.providerRefundId ?? '—'}</Td><Td><Badge tone={x.status === 'PROCESSED' ? 'green' : x.status === 'FAILED' ? 'red' : 'amber'}>{titleCase(x.status)}</Badge></Td><Td className="tabular-nums">{money(x.amount)}</Td></tr>)}
          </Table>
        ) : (
          <>
            <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="mb-4 w-48"><option value="">All</option><option value="PENDING">Pending</option><option value="ELIGIBLE">Eligible for payout</option><option value="ON_HOLD">On hold</option><option value="PAID">Paid</option><option value="REVERSED">Reversed</option></Select>
            <Table head={['Seller', 'Order', 'Gross', 'Commission', 'Net payout', 'Status', '']} empty={!s.data?.settlements.length}>
              {s.data?.settlements.map((x) => <tr key={x.id}><Td>{x.seller.businessName}</Td><Td>{x.order.orderNumber}</Td><Td className="tabular-nums">{money(x.grossAmount)}</Td><Td className="tabular-nums text-muted">{money(x.commissionAmount)}</Td><Td className="font-medium tabular-nums">{money(x.netAmount)}</Td><Td><Badge tone={x.status === 'PAID' ? 'green' : x.status === 'ELIGIBLE' ? 'gold' : x.status === 'ON_HOLD' || x.status === 'REVERSED' ? 'red' : 'neutral'}>{titleCase(x.status)}</Badge>{x.reference && <p className="text-[11px] text-muted">{x.reference}</p>}</Td><Td className="text-right">{x.status === 'ELIGIBLE' && <Button size="sm" variant="secondary" onClick={() => setPay(x.id)}>Record payout</Button>}</Td></tr>)}
            </Table>
            <p className="mt-3 text-xs text-muted">Payouts are recorded manually in this MVP. Automated transfers (e.g. Razorpay Route) are planned.</p>
          </>
        )}
      </div>
      <Modal open={!!pay} onClose={() => setPay(null)} title="Record payout">
        <Input label="Bank / UTR reference" value={ref} onChange={(e) => setRef(e.target.value)} />
        <div className="mt-4 flex justify-end"><Button disabled={ref.length < 3} onClick={async () => { if (await act(() => api.post(`/admin/settlements/${pay}/mark-paid`, { reference: ref }), 'Payout recorded')) { setPay(null); setRef(''); } }}>Mark as paid</Button></div>
      </Modal>
    </div>
  );
}

interface D { id: string; type: string; reason: string; description: string; status: string; sellerResponse: string | null; resolution: string | null; resolutionNote: string | null; createdAt: string; order: { id: string; orderNumber: string; total: number }; customer: { name: string }; seller: { businessName: string }; evidence: { id: string; note: string }[] }
export function AdminDisputes() {
  const [tab, setTab] = useState('open');
  const [open, setOpen] = useState<D | null>(null);
  const [f, setF] = useState({ outcome: 'RESOLVED', resolution: 'ALTERATION', refundAmount: '', note: '' });
  const act = useAct();
  const q = useQuery({ queryKey: ['admin', 'disputes', tab], queryFn: () => api.get<{ disputes: D[] }>(`/admin/disputes?status=${tab}`) });
  return (
    <div>
      <h1 className="text-3xl">Disputes & escalations</h1>
      <p className="mb-4 mt-1 text-sm text-muted">Customer issue → seller response → evidence → LOOME decision. Seller payouts are held while a dispute is open.</p>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }]} />
      <div className="mt-6 space-y-3">
        {q.isLoading ? <PageLoader /> : !q.data?.disputes.length ? <EmptyState title={tab === 'open' ? 'No open disputes' : 'No closed disputes yet'} /> : q.data.disputes.map((d) => (
          <div key={d.id} className="card p-5 text-sm">
            <div className="flex flex-wrap justify-between gap-2"><p className="font-medium">{titleCase(d.type)}: {d.reason} · <Link to={`/admin/orders/${d.order.id}`} className="link font-normal">{d.order.orderNumber}</Link></p><Badge tone={d.status === 'RESOLVED' ? 'green' : d.status === 'REJECTED' ? 'red' : 'amber'}>{titleCase(d.status)}</Badge></div>
            <p className="text-xs text-muted">{d.customer.name} vs {d.seller.businessName} · {relative(d.createdAt)} · order total {money(d.order.total)}</p>
            <p className="mt-2 text-ink-2">{d.description}</p>
            {d.sellerResponse && <p className="mt-2 rounded-lg bg-paper-2 p-2 text-xs"><b>Seller:</b> {d.sellerResponse}</p>}
            {d.resolution && <p className="mt-2 text-xs"><b>Decision:</b> {titleCase(d.resolution)} · {d.resolutionNote}</p>}
            {tab === 'open' && <Button size="sm" className="mt-3" onClick={() => setOpen(d)}>Decide</Button>}
          </div>
        ))}
      </div>
      <Modal open={!!open} onClose={() => setOpen(null)} title="Resolve dispute">
        <div className="space-y-3">
          <Select label="Outcome" value={f.outcome} onChange={(e) => setF({ ...f, outcome: e.target.value })}><option value="RESOLVED">Resolve in customer's favour</option><option value="REJECTED">Reject request</option></Select>
          <Select label="Resolution" value={f.resolution} onChange={(e) => setF({ ...f, resolution: e.target.value })}>{['REFUND', 'REPLACEMENT', 'ALTERATION', 'REPRODUCTION', 'NO_ACTION'].map((r) => <option key={r} value={r}>{titleCase(r)}</option>)}</Select>
          {f.resolution === 'REFUND' && f.outcome === 'RESOLVED' && <Input label="Refund amount (₹), empty for full" type="number" value={f.refundAmount} onChange={(e) => setF({ ...f, refundAmount: e.target.value })} />}
          <Textarea label="Decision note (sent to both parties)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          <div className="flex justify-end"><Button disabled={f.note.length < 3} onClick={async () => { if (await act(() => api.post(`/admin/disputes/${open!.id}/resolve`, { ...f, refundAmount: f.refundAmount ? Number(f.refundAmount) : undefined }), 'Decision recorded')) setOpen(null); }}>Record decision</Button></div>
        </div>
      </Modal>
    </div>
  );
}

export function AdminReviews() {
  const [status, setStatus] = useState('PUBLISHED');
  const act = useAct();
  const q = useQuery({ queryKey: ['admin', 'reviews', status], queryFn: () => api.get<{ reviews: { id: string; rating: number; text: string | null; status: string; moderationReason: string | null; createdAt: string; customer: { name: string; email: string }; product: { title: string }; seller: { businessName: string } }[] }>(`/admin/reviews?status=${status}`) });
  return (
    <div>
      <h1 className="mb-4 text-3xl">Review moderation</h1>
      <Tabs value={status} onChange={setStatus} tabs={[{ value: 'PUBLISHED', label: 'Published' }, { value: 'HIDDEN', label: 'Hidden' }, { value: 'REMOVED', label: 'Removed' }]} />
      <div className="mt-6 grid gap-3 md:grid-cols-2">
        {q.data?.reviews.length === 0 && <div className="md:col-span-2"><EmptyState title="No reviews in this state" /></div>}
        {q.data?.reviews.map((r) => (
          <Card key={r.id} title={r.product.title} action={<Stars value={r.rating} count={1} />}>
            <p className="text-sm">{r.text ?? <span className="text-muted">No text</span>}</p>
            <p className="mt-2 text-xs text-muted">{r.customer.name} ({r.customer.email}) · {r.seller.businessName} · {date(r.createdAt)}</p>
            {r.moderationReason && <p className="mt-1 text-xs text-danger">{r.moderationReason}</p>}
            <div className="mt-3 flex gap-2">
              {status !== 'PUBLISHED' && <Button size="sm" variant="secondary" onClick={() => act(() => api.post(`/admin/reviews/${r.id}/moderate`, { status: 'PUBLISHED' }), 'Review published')}>Publish</Button>}
              {status !== 'HIDDEN' && <Button size="sm" variant="secondary" onClick={() => act(() => api.post(`/admin/reviews/${r.id}/moderate`, { status: 'HIDDEN', reason: 'Hidden pending review' }), 'Review hidden')}>Hide</Button>}
              {status !== 'REMOVED' && <Button size="sm" variant="ghost" className="text-danger" onClick={() => act(() => api.post(`/admin/reviews/${r.id}/moderate`, { status: 'REMOVED', reason: 'Violates review guidelines' }), 'Review removed')}>Remove</Button>}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
