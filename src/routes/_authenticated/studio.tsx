import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { generateProductDescription } from "@/lib/ai.functions";
import { getMyKyc, getMyTrustScore } from "@/lib/seller-kyc.functions";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, ShieldCheck, AlertTriangle } from "lucide-react";
import { SellerBadgeRow } from "@/components/seller-badges";

export const Route = createFileRoute("/_authenticated/studio")({
  component: Studio,
  head: () => ({ meta: [{ title: "Seller studio — Loome" }] }),
});

type Product = { id: string; title: string; price: number; status: string };

function Studio() {
  const { user } = Route.useRouteContext();
  const kycFn = useServerFn(getMyKyc);
  const scoreFn = useServerFn(getMyTrustScore);
  const [seller, setSeller] = useState<any>(null);
  const [score, setScore] = useState<any>(null);
  const [badges, setBadges] = useState<string[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("Tailoring");
  const [notes, setNotes] = useState("");
  const [description, setDescription] = useState("");
  const [publish, setPublish] = useState(false);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const genDesc = useServerFn(generateProductDescription);

  async function load() {
    const [{ data: prods }, s, ts, { data: bg }] = await Promise.all([
      supabase.from("products").select("id,title,price,status").eq("seller_id", user.id).order("created_at", { ascending: false }),
      kycFn(),
      scoreFn(),
      supabase.from("seller_badges").select("badge").eq("seller_id", user.id),
    ]);
    setProducts((prods ?? []) as Product[]);
    setSeller(s);
    setScore(ts);
    setBadges((bg ?? []).map((b: any) => b.badge));
  }
  useEffect(() => { load(); }, [user.id]);

  const status = seller?.status ?? "pending";
  const isApproved = status === "approved";

  async function suggestCopy() {
    if (!name) return toast.error("Add a product name first");
    setAiLoading(true);
    try { const out = await genDesc({ data: { name, category, notes } }); setDescription(out.description); }
    catch (e) { toast.error(e instanceof Error ? e.message : "AI failed"); }
    finally { setAiLoading(false); }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.from("products").insert({
        seller_id: user.id, title: name, price: Number(price),
        description: `[${category}]\n\n${description}`,
        status: publish && isApproved ? "published" : "draft",
      });
      if (error) throw error;
      toast.success(publish && isApproved ? "Published" : "Draft saved");
      setName(""); setPrice(""); setNotes(""); setDescription(""); setPublish(false);
      load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Save failed"); }
    finally { setLoading(false); }
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-accent">Seller studio</p>
            <h1 className="mt-2 font-serif text-4xl">Your atelier</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/studio/ai-tools" className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/5 px-4 py-2 text-sm text-accent hover:bg-accent/10">
              <Sparkles className="h-4 w-4" /> AI tools
            </Link>
            <Link to="/studio/passport" className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm hover:bg-secondary">
              Fashion passports
            </Link>
          </div>

          {seller && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-2xl border border-border/60 bg-card px-4 py-2">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Trust score</div>
                <div className="font-serif text-2xl leading-none">{score?.trust_score ?? 0}<span className="text-sm text-muted-foreground">/100</span></div>
              </div>
              <StatusBanner status={status} reason={seller?.rejection_reason} />
            </div>
          )}
        </div>

        {badges.length > 0 && <div className="mt-4"><SellerBadgeRow badges={badges} /></div>}

        {!isApproved && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-accent/40 bg-accent/5 p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-accent" />
              <div>
                <div className="font-medium">{status === "under_review" ? "Verification in progress" : status === "rejected" ? "Application needs attention" : "Complete verification to sell"}</div>
                <p className="text-sm text-muted-foreground">Only approved ateliers can publish products. It takes a few minutes.</p>
              </div>
            </div>
            <Link to="/studio/verify" className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm text-cream hover:bg-ink/90">
              <ShieldCheck className="h-4 w-4" /> {seller ? "Continue verification" : "Start verification"}
            </Link>
          </div>
        )}

        <div className="mt-10 grid gap-10 lg:grid-cols-5">
          <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-6 lg:col-span-3">
            <h2 className="font-serif text-2xl">New listing</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Label htmlFor="name">Piece name</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required className="mt-1.5" /></div>
              <div><Label htmlFor="price">Price (USD)</Label>
                <Input id="price" type="number" min="0" step="1" value={price} onChange={(e) => setPrice(e.target.value)} required className="mt-1.5" /></div>
              <div><Label htmlFor="cat">Category</Label>
                <select id="cat" value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option>Tailoring</option><option>Occasion</option><option>Leather & Accessories</option><option>Everyday</option>
                </select></div>
              <div className="sm:col-span-2"><Label htmlFor="notes">Notes for AI (materials, fit, story)</Label>
                <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1.5" rows={3} /></div>
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="desc">Description</Label>
                  <button type="button" onClick={suggestCopy} disabled={aiLoading} className="inline-flex items-center gap-1.5 text-xs text-accent hover:underline">
                    <Sparkles className="h-3.5 w-3.5" /> {aiLoading ? "Writing…" : "Suggest with AI"}
                  </button>
                </div>
                <Textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1.5" rows={5} />
              </div>
              <label className={`sm:col-span-2 flex items-center gap-2 text-sm ${!isApproved ? "opacity-50" : ""}`}>
                <input type="checkbox" checked={publish} disabled={!isApproved} onChange={(e) => setPublish(e.target.checked)} />
                Publish immediately {!isApproved && <span className="text-xs text-muted-foreground">(requires approval)</span>}
              </label>
            </div>
            <Button type="submit" disabled={loading} className="mt-6 rounded-full">{loading ? "Saving…" : publish && isApproved ? "Publish listing" : "Save draft"}</Button>
          </form>

          <div className="lg:col-span-2">
            <h2 className="font-serif text-2xl">Your listings</h2>
            <div className="mt-4 space-y-3">
              {products.length === 0 && <p className="text-sm text-muted-foreground">No listings yet.</p>}
              {products.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-border bg-card p-4">
                  <div><div className="font-medium">{p.title}</div><div className="text-xs text-muted-foreground capitalize">{p.status}</div></div>
                  <div className="text-sm">${p.price}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}

function StatusBanner({ status, reason }: { status: string; reason?: string | null }) {
  const map: Record<string, string> = {
    pending: "bg-slate-100 text-slate-700",
    under_review: "bg-amber-100 text-amber-800",
    approved: "bg-emerald-100 text-emerald-700",
    rejected: "bg-red-100 text-red-700",
    suspended: "bg-neutral-800 text-white",
  };
  return (
    <div className={`rounded-full px-4 py-2 text-xs uppercase tracking-widest ${map[status]}`} title={reason ?? undefined}>{status.replace("_"," ")}</div>
  );
}
