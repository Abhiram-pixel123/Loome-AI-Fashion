import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { money, titleCase } from '../../lib/format';
import type { OptionType } from '../../types';
import { Badge } from '../../components/ui/Misc';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Checkbox, Input, Select, Textarea } from '../../components/ui/Field';
import { EmptyState, ErrorState, PageLoader } from '../../components/ui/States';
import { ProductImage } from '../../components/ProductImage';
import { Table, Td, Card } from '../../components/Charts';
import { useToast } from '../../components/ui/Toast';
import { useSellerMe } from './shared';

interface SP { id: string; title: string; slug: string; status: string; basePrice: number; madeToOrder: boolean; productionDays: number; moderationNote: string | null; images: { url: string }[]; category: { name: string }; inventory: { size: string; quantity: number }[]; _count: { orderItems: number }; sizes: string[] }

export default function SellerProducts() {
  const q = useQuery({ queryKey: ['seller', 'products'], queryFn: () => api.get<{ products: SP[] }>('/seller/products') });
  const me = useSellerMe();
  const qc = useQueryClient();
  const toast = useToast();
  return (
    <div>
      <div className="mb-6 flex items-center justify-between"><h1 className="text-3xl">Products</h1><ButtonLink to="/seller/products/new"><Plus className="h-4 w-4" />Add product</ButtonLink></div>
      {me.data && me.data.seller.status !== 'APPROVED' && <p className="mb-4 rounded-xl bg-gold-soft/30 p-3 text-sm">Products become visible to customers after your account is verified.</p>}
      {q.isLoading ? <PageLoader /> : q.error ? <ErrorState error={q.error} retry={q.refetch} /> : !q.data?.products.length ? <EmptyState title="No products yet" body="Add your first piece with photos, pricing and customization options." action={<ButtonLink to="/seller/products/new">Add product</ButtonLink>} /> : (
        <Table head={['Product', 'Category', 'Price', 'Stock', 'Orders', 'Status', '']}>
          {q.data.products.map((p) => (
            <tr key={p.id}>
              <Td><div className="flex items-center gap-3"><div className="h-12 w-9 overflow-hidden rounded-lg"><ProductImage url={p.images[0]?.url} alt="" /></div><div><p className="font-medium">{p.title}</p><p className="text-xs text-muted">{p.productionDays} days to make</p></div></div></Td>
              <Td>{p.category.name}</Td>
              <Td className="tabular-nums">{money(p.basePrice)}</Td>
              <Td>{p.madeToOrder ? <span className="text-xs text-muted">Made to order</span> : <span className={p.inventory.some((i) => i.quantity <= 2) ? 'text-oxblood' : ''}>{p.inventory.reduce((s, i) => s + i.quantity, 0)} units</span>}</Td>
              <Td>{p._count.orderItems}</Td>
              <Td><Badge tone={p.status === 'ACTIVE' ? 'green' : p.status === 'REMOVED' ? 'red' : 'neutral'}>{titleCase(p.status)}</Badge>{p.moderationNote && <p className="mt-1 max-w-40 text-[11px] text-danger">{p.moderationNote}</p>}</Td>
              <Td className="text-right"><div className="flex justify-end gap-3 text-xs">
                {p.status !== 'REMOVED' && <Link to={`/seller/products/${p.id}`} className="link">Edit</Link>}
                <button className="text-muted hover:text-danger" onClick={async () => { if (!confirm(`Archive "${p.title}"?`)) return; try { await api.del(`/seller/products/${p.id}`); qc.invalidateQueries({ queryKey: ['seller', 'products'] }); toast.success('Product archived'); } catch (e) { toast.error(e); } }}>Archive</button>
              </div></Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

const OPTION_TYPES: OptionType[] = ['FABRIC', 'COLOR', 'STYLE', 'NECKLINE', 'SLEEVE', 'LENGTH', 'FIT', 'PATTERN', 'EMBROIDERY'];
const GARMENTS = ['kurti', 'saree', 'dress', 'shirt', 'trouser', 'lehenga', 'jacket', 'accessory'];
const VALUE_HINT: Partial<Record<OptionType, string>> = { COLOR: 'hex, e.g. #6E1F2E', NECKLINE: 'round · v · mandarin · boat · sweetheart · collar', SLEEVE: 'none · short · three-quarter · full', LENGTH: 'short · knee · calf · floor', FIT: 'slim · regular · relaxed', PATTERN: 'solid · floral · ikat · stripes · motif', EMBROIDERY: 'none · neck · allover', FABRIC: 'cotton · silk · linen · velvet…' };
type Opt = { type: OptionType; label: string; value: string; priceDelta: number };
const EMPTY = { title: '', description: '', categoryId: '', basePrice: '', sizes: 'XS, S, M, L, XL', tags: '', garmentType: 'kurti', isCustomizable: false, madeToOrder: false, productionDays: '7', returnPolicy: 'STANDARD_RETURN', status: 'DRAFT' };

export function ProductForm() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const cats = useQuery({ queryKey: ['categories'], queryFn: () => api.get<{ categories: { id: string; name: string }[] }>('/categories') });
  const existing = useQuery({ queryKey: ['seller', 'product', id], queryFn: () => api.get<{ product: Record<string, never> & { images: { url: string; alt: string }[]; options: (Opt & { priceDelta: number })[]; inventory: { size: string; quantity: number }[] } }>(`/seller/products/${id}`), enabled: !isNew });
  const [f, setF] = useState(EMPTY);
  const [images, setImages] = useState<{ url: string; alt: string }[]>([]);
  const [options, setOptions] = useState<Opt[]>([]);
  const [stock, setStock] = useState<Record<string, number>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [aiNote, setAiNote] = useState('');
  const [price, setPrice] = useState<{ enoughData: boolean; low?: number; median?: number; high?: number; label: string } | null>(null);

  useEffect(() => {
    const p = existing.data?.product as unknown as Record<string, unknown> | undefined;
    if (!p) return;
    setF({ title: p.title as string, description: p.description as string, categoryId: p.categoryId as string, basePrice: String((p.basePrice as number) / 100), sizes: (p.sizes as string[]).join(', '), tags: (p.tags as string[]).join(', '), garmentType: p.garmentType as string, isCustomizable: p.isCustomizable as boolean, madeToOrder: p.madeToOrder as boolean, productionDays: String(p.productionDays), returnPolicy: p.returnPolicy as string, status: p.status as string });
    setImages(existing.data!.product.images.map((i) => ({ url: i.url, alt: i.alt })));
    setOptions(existing.data!.product.options.map((o) => ({ type: o.type, label: o.label, value: o.value, priceDelta: o.priceDelta / 100 })));
    setStock(Object.fromEntries(existing.data!.product.inventory.map((i) => [i.size, i.quantity])));
  }, [existing.data]);

  useEffect(() => {
    if (!f.categoryId) return;
    api.get<typeof price>(`/ai/seller/price-suggestion?categoryId=${f.categoryId}`).then(setPrice).catch(() => setPrice(null));
  }, [f.categoryId]);

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value });
  const sizes = f.sizes.split(',').map((s) => s.trim()).filter(Boolean);

  const upload = async (file?: File) => {
    if (!file) return;
    try { const r = await api.upload('PRODUCT_IMAGE', file); setImages((i) => [...i, { url: r.url, alt: f.title }]); } catch (e) { toast.error(e); }
  };
  const draft = async () => {
    try {
      const r = await api.post<{ description: string; tags: string[]; label: string }>('/ai/seller/description', { title: f.title, category: cats.data?.categories.find((c) => c.id === f.categoryId)?.name, fabric: options.find((o) => o.type === 'FABRIC')?.label, details: f.description.slice(0, 400) || undefined });
      setF({ ...f, description: r.description, tags: [...new Set([...f.tags.split(',').map((t) => t.trim()).filter(Boolean), ...r.tags])].join(', ') });
      setAiNote(r.label);
    } catch (e) { toast.error(e); }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    const body = { ...f, basePrice: Number(f.basePrice), productionDays: Number(f.productionDays), sizes, tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean), images, options: f.isCustomizable ? options.filter((o) => o.label && o.value) : [] };
    try {
      let pid = id;
      if (isNew) pid = (await api.post<{ product: { id: string } }>('/seller/products', body)).product.id;
      else await api.put(`/seller/products/${id}`, body);
      if (!f.madeToOrder && sizes.length) await api.put(`/seller/products/${pid}/inventory`, { items: sizes.map((s) => ({ size: s, quantity: stock[s] ?? 0 })) });
      qc.invalidateQueries({ queryKey: ['seller'] });
      toast.success('Product saved');
      nav('/seller/products');
    } catch (err) {
      if (err instanceof ApiError && err.details) setErrors(err.details as Record<string, string>); else toast.error(err);
    } finally { setBusy(false); }
  };
  if (!isNew && existing.isLoading) return <PageLoader />;

  return (
    <form onSubmit={save} noValidate>
      <div className="mb-6 flex items-center justify-between"><h1 className="text-3xl">{isNew ? 'New product' : 'Edit product'}</h1><div className="flex gap-2"><ButtonLink to="/seller/products" variant="ghost">Cancel</ButtonLink><Button loading={busy}>Save</Button></div></div>
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card title="Details">
            <div className="space-y-4">
              <Input label="Title" value={f.title} onChange={set('title')} error={errors.title} />
              <div>
                <Textarea label="Description" value={f.description} onChange={set('description')} error={errors.description} rows={5} />
                <div className="mt-1 flex items-center gap-3"><Button type="button" size="sm" variant="ghost" onClick={draft} disabled={f.title.length < 3}><Sparkles className="h-3.5 w-3.5 text-gold" />Draft with AI</Button>{aiNote && <span className="text-[11px] text-muted">{aiNote}</span>}</div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Select label="Category" value={f.categoryId} onChange={set('categoryId')} error={errors.categoryId}><option value="">Choose…</option>{cats.data?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
                <Select label="Garment template (for previews)" value={f.garmentType} onChange={set('garmentType')}>{GARMENTS.map((g) => <option key={g} value={g}>{titleCase(g)}</option>)}</Select>
                <Input label="Base price (₹)" type="number" min={1} value={f.basePrice} onChange={set('basePrice')} error={errors.basePrice} hint={price?.enoughData ? `${price.label}: ${money(price.low)}–${money(price.high)}, median ${money(price.median)}` : undefined} />
                <Input label="Production time (days)" type="number" min={1} value={f.productionDays} onChange={set('productionDays')} error={errors.productionDays} />
                <Input label="Sizes (comma separated, empty for one-size)" value={f.sizes} onChange={set('sizes')} />
                <Input label="Tags" value={f.tags} onChange={set('tags')} hint="e.g. wedding, handloom, silk" />
              </div>
            </div>
          </Card>
          <Card title="Customization options" action={<Checkbox label="Customizable" checked={f.isCustomizable} onChange={set('isCustomizable')} />}>
            {!f.isCustomizable ? <p className="text-sm text-muted">Enable to let customers pick fabric, colour, neckline and more in Loome Studio.</p> : (
              <div className="space-y-2">
                {options.map((o, i) => (
                  <div key={i} className="grid grid-cols-[120px_1fr_1fr_90px_32px] items-start gap-2">
                    <Select aria-label="Type" value={o.type} onChange={(e) => setOptions(options.map((x, k) => k === i ? { ...x, type: e.target.value as OptionType } : x))}>{OPTION_TYPES.map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}</Select>
                    <Input aria-label="Label" placeholder="Label" value={o.label} onChange={(e) => setOptions(options.map((x, k) => k === i ? { ...x, label: e.target.value } : x))} />
                    <Input aria-label="Value" placeholder={VALUE_HINT[o.type] ?? 'value'} value={o.value} onChange={(e) => setOptions(options.map((x, k) => k === i ? { ...x, value: e.target.value } : x))} />
                    <Input aria-label="Extra price" type="number" placeholder="+₹" value={o.priceDelta} onChange={(e) => setOptions(options.map((x, k) => k === i ? { ...x, priceDelta: Number(e.target.value) } : x))} />
                    <button type="button" onClick={() => setOptions(options.filter((_, k) => k !== i))} className="mt-2.5 text-muted hover:text-danger" aria-label="Remove option"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
                <Button type="button" size="sm" variant="secondary" onClick={() => setOptions([...options, { type: 'COLOR', label: '', value: '', priceDelta: 0 }])}><Plus className="h-3.5 w-3.5" />Add option</Button>
                <p className="text-xs text-muted">The value is what the Studio preview uses. Extra price is added on top of the base price.</p>
              </div>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Images">
            <div className="grid grid-cols-3 gap-2">
              {images.map((im, i) => (
                <div key={i} className="relative aspect-[3/4] overflow-hidden rounded-xl">
                  <ProductImage url={im.url} alt={im.alt} />
                  <button type="button" onClick={() => setImages(images.filter((_, k) => k !== i))} className="absolute right-1 top-1 rounded-full bg-white/90 p-1" aria-label="Remove image"><X className="h-3 w-3" /></button>
                </div>
              ))}
              {images.length < 8 && (
                <label className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-line text-xs text-muted hover:border-ink/40">
                  <Upload className="mb-1 h-4 w-4" />Upload
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
                </label>
              )}
            </div>
            <p className="mt-2 text-xs text-muted">JPG, PNG or WebP, up to 5 MB. Files are type-checked on the server.</p>
          </Card>
          <Card title="Availability">
            <div className="space-y-4">
              <Select label="Status" value={f.status} onChange={set('status')}><option value="DRAFT">Draft (hidden)</option><option value="ACTIVE">Active</option><option value="ARCHIVED">Archived</option></Select>
              <Checkbox label="Made to order (no stock tracking)" checked={f.madeToOrder} onChange={set('madeToOrder')} />
              <Select label="Return policy" value={f.returnPolicy} onChange={set('returnPolicy')}><option value="STANDARD_RETURN">Standard returns</option><option value="ALTERATION_ONLY">Custom: alteration / remake only</option><option value="NO_RETURN">No returns</option></Select>
            </div>
          </Card>
          {!f.madeToOrder && sizes.length > 0 && (
            <Card title="Inventory">
              <div className="grid grid-cols-3 gap-2">{sizes.map((s) => <Input key={s} label={s} type="number" min={0} value={stock[s] ?? 0} onChange={(e) => setStock({ ...stock, [s]: Number(e.target.value) })} />)}</div>
            </Card>
          )}
        </div>
      </div>
    </form>
  );
}

export function Inventory() {
  const q = useQuery({ queryKey: ['seller', 'products'], queryFn: () => api.get<{ products: SP[] }>('/seller/products') });
  const toast = useToast();
  const qc = useQueryClient();
  const [edits, setEdits] = useState<Record<string, Record<string, number>>>({});
  if (q.isLoading) return <PageLoader />;
  const tracked = q.data?.products.filter((p) => !p.madeToOrder && p.inventory.length) ?? [];
  return (
    <div>
      <h1 className="mb-6 text-3xl">Inventory</h1>
      {!tracked.length ? <EmptyState title="No stock-tracked products" body="Made-to-order products don't need inventory." /> : (
        <div className="space-y-3">
          {tracked.map((p) => (
            <div key={p.id} className="card flex flex-wrap items-end gap-4 p-4">
              <p className="w-48 font-medium">{p.title}</p>
              {p.inventory.map((i) => (
                <label key={i.size} className="text-xs text-muted">{i.size}
                  <input type="number" min={0} className={`input mt-1 w-20 ${(edits[p.id]?.[i.size] ?? i.quantity) <= 2 ? 'border-oxblood/50' : ''}`} value={edits[p.id]?.[i.size] ?? i.quantity} onChange={(e) => setEdits({ ...edits, [p.id]: { ...edits[p.id], [i.size]: Number(e.target.value) } })} />
                </label>
              ))}
              {edits[p.id] && <Button size="sm" onClick={async () => { try { await api.put(`/seller/products/${p.id}/inventory`, { items: Object.entries(edits[p.id]).map(([size, quantity]) => ({ size, quantity })) }); toast.success('Stock updated'); setEdits({ ...edits, [p.id]: undefined as never }); qc.invalidateQueries({ queryKey: ['seller', 'products'] }); } catch (e) { toast.error(e); } }}>Save</Button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
