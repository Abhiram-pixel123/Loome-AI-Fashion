import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  COLORS, EMBELLISHMENTS, EMPTY_DESIGN, FABRICS, FITS, GARMENT_TYPES, MEASUREMENT_FIELDS,
  NECKLINES, SLEEVES, STUDIO_STEPS, estimateDesign, type DesignConfig,
} from "@/lib/loome-studio-options";
import { adviseDesign, getSharedDraft, saveDraft } from "@/lib/loome-studio.functions";
import { supabase } from "@/integrations/supabase/client";
import { Box, Leaf, Scissors, Share2, Sparkles } from "lucide-react";


const SITE = "https://loom-fashion-ai.lovable.app";

export const Route = createFileRoute("/loome-studio")({
  component: LoomeStudio,
  head: () => ({
    meta: [
      { title: "Loome Studio — design your own made-to-measure piece" },
      { name: "description", content: "Choose fabric, colour, silhouette and embroidery, get AI styling advice, and get matched with a verified atelier." },
      { property: "og:title", content: "Loome Studio — design your own made-to-measure piece" },
      { property: "og:description", content: "Design a custom garment step by step and get matched with a verified maker." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: `${SITE}/loome-studio` }],
  }),
});

function LoomeStudio() {
  const [step, setStep] = useState(0);
  const [cfg, setCfg] = useState<DesignConfig>({ ...EMPTY_DESIGN });
  const [title, setTitle] = useState("My Loome design");
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  const set = <K extends keyof DesignConfig>(k: K, v: DesignConfig[K]) => setCfg((c) => ({ ...c, [k]: v }));
  const estimate = useMemo(() => estimateDesign(cfg), [cfg]);

  const adviseFn = useServerFn(adviseDesign);
  const saveFn = useServerFn(saveDraft);
  const sharedFn = useServerFn(getSharedDraft);

  // Open a shared design (?d=<share token>) read-only into the wizard.
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("d");
    if (!token) return;
    let cancelled = false;
    sharedFn({ data: { token } })
      .then((row) => {
        if (cancelled || !row) return;
        setCfg({ ...EMPTY_DESIGN, ...(row.config as DesignConfig) });
        setTitle(row.title);
        setStep(STUDIO_STEPS.length - 1);
        toast.success("Shared design loaded");
      })
      .catch(() => toast.error("That share link is no longer valid"));
    return () => {
      cancelled = true;
    };
  }, [sharedFn]);


  const advise = useMutation({
    mutationFn: () => adviseFn({ data: cfg }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "AI unavailable"),
  });

  const save = useMutation({
    mutationFn: async (status: "draft" | "submitted") => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sign in to save your design");
      return saveFn({
        data: {
          title,
          config: cfg,
          estimated_price: estimate.price,
          estimated_days: estimate.days,
          sustainability_score: estimate.sustainability,
          matched_seller_id: advise.data?.match?.id ?? null,
          ai_notes: advise.data?.notes ?? undefined,
          status,
        },
      });
    },
    onSuccess: (res, status) => {
      if (res?.share_token) setShareUrl(`${window.location.origin}/loome-studio?d=${res.share_token}`);
      toast.success(status === "submitted" ? "Design sent to your maker" : "Draft saved");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Save failed"),
  });

  const canNext = [
    !!cfg.garment, !!cfg.fabric, cfg.colors.length > 0, !!cfg.sleeve, !!cfg.neckline,
    !!cfg.fit, !!cfg.embellishment, true, true, true,
  ][step];

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <p className="eyebrow text-accent">Signature</p>
        <h1 className="mt-2 font-serif text-4xl sm:text-5xl">Loome Studio</h1>
        <p className="mt-3 max-w-xl text-sm text-muted-foreground">
          Design a piece from the thread up. Ten considered steps, an AI second opinion, and a verified atelier matched to your brief.
        </p>

        {/* Step rail */}
        <div className="mt-8 flex flex-wrap gap-2">
          {STUDIO_STEPS.map((s, i) => (
            <button
              key={s}
              onClick={() => setStep(i)}
              className={`rounded-full border px-3 py-1 text-xs transition ${
                i === step ? "border-accent bg-accent/10 text-accent" : i < step ? "border-border text-foreground/70" : "border-border/60 text-muted-foreground"
              }`}
            >
              {i + 1}. {s}
            </button>
          ))}
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          <section className="rounded-3xl border border-border bg-card p-6 sm:p-8 lg:col-span-2">
            {step === 0 && (
              <Choice title="What are we making?" options={GARMENT_TYPES.map((g) => ({ key: g.key, label: g.label, hint: `from $${g.base}` }))} value={cfg.garment} onSelect={(v) => set("garment", v)} />
            )}
            {step === 1 && (
              <Choice title="Choose a fabric" options={FABRICS.map((f) => ({ key: f.key, label: f.label, hint: `sustainability ${f.sustain}/10` }))} value={cfg.fabric} onSelect={(v) => set("fabric", v)} />
            )}
            {step === 2 && (
              <div>
                <StepTitle>Pick your palette</StepTitle>
                <div className="mt-6 grid grid-cols-4 gap-4 sm:grid-cols-8">
                  {COLORS.map((c) => {
                    const on = cfg.colors.includes(c.key);
                    return (
                      <button
                        key={c.key}
                        onClick={() => set("colors", on ? cfg.colors.filter((x) => x !== c.key) : [...cfg.colors, c.key])}
                        className="group text-center"
                        aria-pressed={on}
                      >
                        <span
                          className={`block aspect-square w-full rounded-full border-2 transition ${on ? "border-accent scale-105" : "border-border"}`}
                          style={{ background: c.hex }}
                        />
                        <span className="mt-2 block text-[11px] text-muted-foreground">{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {step === 3 && <Choice title="Sleeve style" options={SLEEVES.map((s) => ({ key: s, label: s }))} value={cfg.sleeve} onSelect={(v) => set("sleeve", v)} />}
            {step === 4 && <Choice title="Neckline" options={NECKLINES.map((s) => ({ key: s, label: s }))} value={cfg.neckline} onSelect={(v) => set("neckline", v)} />}
            {step === 5 && <Choice title="How should it sit?" options={FITS.map((s) => ({ key: s, label: s }))} value={cfg.fit} onSelect={(v) => set("fit", v)} />}
            {step === 6 && (
              <Choice
                title="Embroidery or print"
                options={EMBELLISHMENTS.map((e) => ({ key: e.key, label: e.label, hint: e.add ? `+$${e.add}` : "included" }))}
                value={cfg.embellishment}
                onSelect={(v) => set("embellishment", v)}
              />
            )}
            {step === 7 && (
              <div>
                <StepTitle>Inspiration (optional)</StepTitle>
                <p className="mt-2 text-sm text-muted-foreground">Paste reference image links — one per line. Your maker sees these with the brief.</p>
                <Textarea
                  rows={4}
                  className="mt-4"
                  value={cfg.inspiration_urls.join("\n")}
                  onChange={(e) => set("inspiration_urls", e.target.value.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 6))}
                />
                <Textarea
                  rows={3}
                  className="mt-4"
                  placeholder="Anything else your maker should know…"
                  value={cfg.notes}
                  onChange={(e) => set("notes", e.target.value)}
                />
              </div>
            )}
            {step === 8 && (
              <div>
                <StepTitle>Measurements</StepTitle>
                <p className="mt-2 text-sm text-muted-foreground">Enter what you know — leave the rest blank and we'll suggest sizes from your style profile.</p>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {MEASUREMENT_FIELDS.map((m) => (
                    <div key={m}>
                      <label className="text-xs uppercase tracking-widest text-muted-foreground">{m}</label>
                      <Input
                        className="mt-1.5"
                        placeholder="inches"
                        value={cfg.measurements[m] ?? ""}
                        onChange={(e) => set("measurements", { ...cfg.measurements, [m]: e.target.value })}
                      />
                    </div>
                  ))}
                </div>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs uppercase tracking-widest text-muted-foreground">Occasion</label>
                    <Input className="mt-1.5" value={cfg.occasion} onChange={(e) => set("occasion", e.target.value)} placeholder="Wedding, work, festival…" />
                  </div>
                  <div>
                    <label className="text-xs uppercase tracking-widest text-muted-foreground">Budget</label>
                    <Input className="mt-1.5" value={cfg.budget} onChange={(e) => set("budget", e.target.value)} placeholder="$300–600" />
                  </div>
                </div>
              </div>
            )}
            {step === 9 && (
              <div>
                <StepTitle>Review & confirm</StepTitle>
                <dl className="mt-6 grid gap-3 sm:grid-cols-2">
                  <Row k="Garment" v={GARMENT_TYPES.find((g) => g.key === cfg.garment)?.label} />
                  <Row k="Fabric" v={FABRICS.find((f) => f.key === cfg.fabric)?.label} />
                  <Row k="Palette" v={cfg.colors.map((c) => COLORS.find((x) => x.key === c)?.label).join(", ")} />
                  <Row k="Sleeve" v={cfg.sleeve} />
                  <Row k="Neckline" v={cfg.neckline} />
                  <Row k="Fit" v={cfg.fit} />
                  <Row k="Embellishment" v={EMBELLISHMENTS.find((e) => e.key === cfg.embellishment)?.label} />
                  <Row k="Occasion" v={cfg.occasion} />
                </dl>

                <div className="mt-8 flex flex-wrap gap-3">
                  <Button variant="outline" className="rounded-full" disabled={advise.isPending} onClick={() => advise.mutate()}>
                    <Sparkles className="mr-2 h-4 w-4" />
                    {advise.isPending ? "Consulting…" : "AI advice + Tailor Match"}
                  </Button>
                  <Input value={title} onChange={(e) => setTitle(e.target.value)} className="max-w-[220px]" />
                  <Button variant="outline" className="rounded-full" onClick={() => save.mutate("draft")} disabled={save.isPending}>
                    Save draft
                  </Button>
                  <Button className="rounded-full" onClick={() => save.mutate("submitted")} disabled={save.isPending || !cfg.garment || !cfg.fabric}>
                    <Scissors className="mr-2 h-4 w-4" /> Confirm design
                  </Button>
                </div>

                {advise.data && (
                  <div className="mt-6 rounded-2xl border border-accent/30 bg-accent/5 p-5">
                    <div className="eyebrow text-accent">Studio notes</div>
                    <p className="mt-2 text-sm leading-relaxed">{advise.data.notes}</p>
                    {advise.data.match && (
                      <p className="mt-4 text-sm">
                        Matched atelier:{" "}
                        <Link to="/designers/$id" params={{ id: advise.data.match.id }} className="font-medium text-accent hover:underline">
                          {advise.data.match.store}
                        </Link>
                      </p>
                    )}
                  </div>
                )}

                {shareUrl && (
                  <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                    <Share2 className="h-3.5 w-3.5" />
                    <button className="underline" onClick={() => { navigator.clipboard.writeText(shareUrl); toast.success("Share link copied"); }}>
                      Copy share link
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="mt-10 flex items-center justify-between">
              <Button variant="ghost" className="rounded-full" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
              <Button className="rounded-full" disabled={!canNext || step === STUDIO_STEPS.length - 1} onClick={() => setStep((s) => s + 1)}>
                Continue
              </Button>
            </div>
          </section>

          {/* Live summary */}
          <aside className="space-y-4">
            <div className="rounded-3xl border border-border bg-card p-6">
              <div className="eyebrow text-muted-foreground">Estimate</div>
              <div className="mt-2 font-serif text-4xl">${estimate.price.toLocaleString()}</div>
              <div className="mt-1 text-sm text-muted-foreground">
                {estimate.days ? `≈ ${estimate.days} days to your door` : "Pick a garment to estimate"}
              </div>
              <div className="mt-5 flex items-center gap-2 text-sm">
                <Leaf className="h-4 w-4 text-accent" />
                Sustainability {estimate.sustainability}/10
                <span className="ml-auto h-1.5 w-20 overflow-hidden rounded-full bg-border">
                  <span className="block h-full rounded-full bg-accent" style={{ width: `${estimate.sustainability * 10}%` }} />
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-3xl border border-dashed border-border p-6 text-sm text-muted-foreground">
              <Box className="h-5 w-5 shrink-0" />
              3D preview arrives in a future release — your configuration is already stored in a 3D-ready format.
            </div>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function StepTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="font-serif text-2xl">{children}</h2>;
}

function Choice({
  title, options, value, onSelect,
}: {
  title: string;
  options: { key: string; label: string; hint?: string }[];
  value: string;
  onSelect: (v: string) => void;
}) {
  return (
    <div>
      <StepTitle>{title}</StepTitle>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {options.map((o) => (
          <button
            key={o.key}
            onClick={() => onSelect(o.key)}
            className={`rounded-2xl border p-4 text-left transition ${
              value === o.key ? "border-accent bg-accent/5" : "border-border hover:border-accent/40"
            }`}
          >
            <div className="text-sm font-medium">{o.label}</div>
            {o.hint && <div className="mt-1 text-xs text-muted-foreground">{o.hint}</div>}
          </button>
        ))}
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v?: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-border/50 pb-2">
      <dt className="text-xs uppercase tracking-widest text-muted-foreground">{k}</dt>
      <dd className="text-sm">{v || "—"}</dd>
    </div>
  );
}
