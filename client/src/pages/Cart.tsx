import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Minus, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { money } from '../lib/format';
import type { Cart as CartT } from '../types';
import { useSeo } from '../hooks/useSeo';
import { ProductImage } from '../components/ProductImage';
import { ButtonLink } from '../components/ui/Button';
import { EmptyState, ErrorState, PageLoader } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { Badge } from '../components/ui/Misc';

export default function Cart() {
  useSeo('Your cart');
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['cart'], queryFn: () => api.get<CartT>('/me/cart') });
  const upd = useMutation({
    mutationFn: ({ id, quantity }: { id: string; quantity?: number }) => (quantity ? api.patch<CartT>(`/me/cart/${id}`, { quantity }) : api.del<CartT>(`/me/cart/${id}`)),
    onSuccess: (data) => qc.setQueryData(['cart'], data),
    onError: (e) => toast.error(e),
  });
  if (q.isLoading) return <PageLoader />;
  if (q.error) return <div className="mx-auto max-w-3xl p-6"><ErrorState error={q.error} retry={q.refetch} /></div>;
  const cart = q.data!;
  const sellers = new Set(cart.lines.map((l) => l.product.seller.id)).size;
  const blocked = cart.lines.some((l) => l.problem);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl">Your cart</h1>
      {!cart.lines.length ? (
        <div className="mt-8"><EmptyState title="Your cart is empty" body="Find something handmade, or design your own in Loome Studio." action={<ButtonLink to="/marketplace">Explore the marketplace</ButtonLink>} /></div>
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_340px]">
          <ul className="divide-y divide-line">
            {cart.lines.map((l) => (
              <li key={l.id} className="flex gap-4 py-5">
                <Link to={`/products/${l.product.slug}`} className="aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-xl"><ProductImage url={l.product.image} alt={l.product.title} /></Link>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-3">
                    <div>
                      <Link to={`/products/${l.product.slug}`} className="font-medium hover:underline">{l.product.title}</Link>
                      <p className="text-xs text-muted">{l.product.seller.businessName}</p>
                    </div>
                    <p className="font-semibold tabular-nums">{money(l.lineTotal)}</p>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                    {l.size && <Badge>Size {l.size}</Badge>}
                    {l.measurement && <Badge tone="gold">Tailored: {l.measurement.label}</Badge>}
                    {l.quoteId && <Badge tone="green">Accepted quote</Badge>}
                    {l.selected.map((s) => <Badge key={s.type}>{s.label}{s.priceDelta > 0 ? ` +${money(s.priceDelta)}` : ''}</Badge>)}
                  </div>
                  {l.problem && <p className="mt-2 flex items-center gap-1.5 text-xs text-danger"><AlertCircle className="h-3.5 w-3.5" />{l.problem}</p>}
                  <div className="mt-3 flex items-center gap-3">
                    {!l.quoteId && (
                      <div className="flex items-center rounded-full border border-line bg-white">
                        <button className="p-2 disabled:opacity-30" disabled={l.quantity <= 1} onClick={() => upd.mutate({ id: l.id, quantity: l.quantity - 1 })} aria-label="Decrease quantity"><Minus className="h-3.5 w-3.5" /></button>
                        <span className="w-6 text-center text-sm tabular-nums" aria-label="Quantity">{l.quantity}</span>
                        <button className="p-2 disabled:opacity-30" disabled={l.quantity >= 10} onClick={() => upd.mutate({ id: l.id, quantity: l.quantity + 1 })} aria-label="Increase quantity"><Plus className="h-3.5 w-3.5" /></button>
                      </div>
                    )}
                    <button onClick={() => upd.mutate({ id: l.id })} className="inline-flex items-center gap-1 text-xs text-muted hover:text-danger"><Trash2 className="h-3.5 w-3.5" />Remove</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <aside className="card h-fit p-6 lg:sticky lg:top-24">
            <h2 className="text-xl">Summary</h2>
            <div className="mt-4 flex justify-between text-sm"><span className="text-muted">Subtotal ({cart.count} items)</span><span className="tabular-nums">{money(cart.subtotal)}</span></div>
            <p className="mt-1 text-xs text-muted">Shipping and final amounts are confirmed at checkout.</p>
            {sellers > 1 && <p className="mt-3 rounded-xl bg-paper-2 p-3 text-xs text-ink-2">Your cart has items from {sellers} makers. They'll be placed as {sellers} orders and tracked separately, with one payment.</p>}
            <ButtonLink to="/checkout" size="lg" className={`mt-6 w-full ${blocked ? 'pointer-events-none opacity-50' : ''}`} aria-disabled={blocked}>Checkout</ButtonLink>
            {blocked && <p className="mt-2 text-xs text-danger">Remove unavailable items to continue.</p>}
          </aside>
        </div>
      )}
    </div>
  );
}
