import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { describeProductFromImage, recommendPricing } from "@/lib/ai-vision.functions";
import { ArrowLeft, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/studio/ai-tools")({
  component: StudioAITools,
  head: () => ({ meta: [{ title: "AI Tools — Studio · Loome" }, { name: "robots", content: "noindex" }] }),
});

function StudioAITools() {
  const [imageUrl, setImageUrl] = useState("");
  const [category, setCategory] = useState("");
  const [hint, setHint] = useState("");
  const [title, setTitle] = useState("");
  const [material, setMaterial] = useState(0);
  const [notes, setNotes] = useState("");

  const describeFn = useServerFn(describeProductFromImage);
  const priceFn = useServerFn(recommendPricing);

  const describe = useMutation({
    mutationFn: () => describeFn({ data: { image_url: imageUrl, category, hint } }),
    onError: (e: Error) => toast.error(e.message),
  });
  const price = useMutation({
    mutationFn: () => priceFn({ data: { title, category, material_cost: Number(material) || 0, notes } }),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <Link to="/studio" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3 w-3" /> Back to studio
      </Link>
      <p className="eyebrow text-accent mt-6 inline-flex items-center gap-2"><Sparkles className="h-3 w-3" /> Seller AI tools</p>
      <h1 className="mt-3 font-serif text-3xl sm:text-4xl">Write and price faster.</h1>

      {/* Describe from image */}
      <section className="mt-10 rounded-2xl border border-border bg-card p-6 sm:p-8">
        <h2 className="font-serif text-2xl">AI Product Description</h2>
        <p className="mt-1 text-sm text-muted-foreground">Paste an image URL. We generate a title, editorial description, and SEO keywords.</p>
        <div className="mt-6 grid gap-3">
          <Field label="Image URL">
            <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category"><input value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" placeholder="Tailoring, Occasion, Leather…" /></Field>
            <Field label="Maker notes (optional)"><input value={hint} onChange={(e) => setHint(e.target.value)} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" placeholder="Fabric, technique, provenance" /></Field>
          </div>
          <button
            onClick={() => describe.mutate()}
            disabled={!imageUrl || describe.isPending}
            className="mt-2 inline-flex w-fit items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {describe.isPending ? "Analyzing…" : "Generate"}
          </button>
        </div>
        {describe.data && (
          <div className="mt-6 grid gap-4 rounded-xl bg-secondary/40 p-5 text-sm">
            <div><div className="eyebrow text-muted-foreground">Title</div><div className="mt-1 font-serif text-lg">{describe.data.title}</div></div>
            <div><div className="eyebrow text-muted-foreground">Description</div><p className="mt-1 whitespace-pre-line">{describe.data.description}</p></div>
            {describe.data.keywords?.length > 0 && (
              <div>
                <div className="eyebrow text-muted-foreground">Keywords</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {describe.data.keywords.map((k: string) => <span key={k} className="rounded-full border border-border px-3 py-0.5 text-xs">{k}</span>)}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Pricing */}
      <section className="mt-8 rounded-2xl border border-border bg-card p-6 sm:p-8">
        <h2 className="font-serif text-2xl">AI Pricing Recommendation</h2>
        <p className="mt-1 text-sm text-muted-foreground">Suggests a fair range grounded in comparable Loome listings.</p>
        <div className="mt-6 grid gap-3">
          <Field label="Piece title"><input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category"><input value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" /></Field>
            <Field label="Material cost (USD)"><input type="number" min={0} value={material} onChange={(e) => setMaterial(Number(e.target.value))} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" /></Field>
          </div>
          <Field label="Notes (optional)"><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" /></Field>
          <button
            onClick={() => price.mutate()}
            disabled={!title || price.isPending}
            className="mt-2 inline-flex w-fit items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {price.isPending ? "Analyzing…" : "Suggest price"}
          </button>
        </div>
        {price.data && (
          <div className="mt-6 grid gap-3 rounded-xl bg-secondary/40 p-5 text-sm sm:grid-cols-3">
            <PriceStat k="Min" v={price.data.min} />
            <PriceStat k="Suggested" v={price.data.suggested} accent />
            <PriceStat k="Max" v={price.data.max} />
            {price.data.reasoning && <p className="sm:col-span-3 text-foreground/70">{price.data.reasoning}</p>}
          </div>
        )}
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="eyebrow text-muted-foreground">{label}</div>
      <div className="mt-1">{children}</div>
    </label>
  );
}

function PriceStat({ k, v, accent }: { k: string; v: number; accent?: boolean }) {
  return (
    <div className={`rounded-lg border ${accent ? "border-accent bg-accent/5" : "border-border"} p-4 text-center`}>
      <div className="eyebrow text-muted-foreground">{k}</div>
      <div className={`mt-1 font-serif text-2xl ${accent ? "text-accent" : ""}`}>${Math.round(v)}</div>
    </div>
  );
}
