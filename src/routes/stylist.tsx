import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { generateStylistPicks } from "@/lib/features.functions";
import { ArrowUpRight, RefreshCw, Sparkles } from "lucide-react";


const TITLE = "AI Personal Stylist — Loome";
const DESC = "Answer a few questions and Loome's AI stylist curates pieces from independent ateliers just for you.";

export const Route = createFileRoute("/stylist")({
  component: StylistPage,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
    ],
  }),
});

const GENDERS = ["Women", "Men", "Unisex"];
const AGES = ["Under 25", "25–34", "35–44", "45+"];
const BODIES = ["Petite", "Slim", "Athletic", "Curvy", "Tall", "Plus"];
const COLORS = ["Ink", "Cream", "Terracotta", "Olive", "Navy", "Wine", "Camel", "Blush"];
const BUDGETS = ["< $150", "$150–400", "$400–1000", "$1000+"];
const STYLES = ["Casual", "Formal", "Streetwear", "Traditional", "Editorial", "Minimalist"];
const OCCASIONS = ["Wedding", "Office", "Party", "College", "Festival", "Everyday", "Vacation"];

type Prefs = {
  gender: string; age: string; body_type: string;
  colors: string[]; budget: string; style: string; occasion: string;
};

function StylistPage() {
  const [prefs, setPrefs] = useState<Prefs>({
    gender: "", age: "", body_type: "", colors: [], budget: "", style: "", occasion: "",
  });
  const runPicks = useServerFn(generateStylistPicks);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const hasAnyPref =
    !!prefs.gender || !!prefs.age || !!prefs.body_type || prefs.colors.length > 0 ||
    !!prefs.budget || !!prefs.style || !!prefs.occasion;
  const mut = useMutation({
    mutationFn: async () => runPicks({ data: prefs }),
    onError: () => toast.error("We couldn't finish your edit — tap retry to try again."),
    onSuccess: (d) => {
      if (!d?.picks?.length) {
        toast.message("No live pieces to curate yet", {
          description: "Designers haven't published pieces to Loome yet. Check back soon.",
        });
      }
    },
  });

  useEffect(() => {
    if ((mut.isPending || mut.data || mut.isError) && resultRef.current) {
      resultRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [mut.isPending, mut.data, mut.isError]);



  const toggle = (key: keyof Prefs, v: string) => {
    setPrefs((p) => {
      if (key === "colors") {
        const arr = p.colors.includes(v) ? p.colors.filter((x) => x !== v) : [...p.colors, v];
        return { ...p, colors: arr };
      }
      return { ...p, [key]: p[key] === v ? "" : v };
    });
  };

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pt-10 pb-24 sm:px-6 lg:px-8 lg:pt-16">
        <div className="max-w-2xl">
          <p className="eyebrow text-accent inline-flex items-center gap-2"><Sparkles className="h-3 w-3" /> AI Personal Stylist</p>
          <h1 className="mt-4 font-serif text-4xl sm:text-5xl leading-[1.05]">
            Tell us how you dress. <em className="text-accent">We'll do the curating.</em>
          </h1>
          <p className="mt-4 text-sm text-foreground/70">
            Answer seven quick prompts. Our stylist reads your answers and hand-picks pieces from independent ateliers on Loome.
          </p>
        </div>

        <div className="mt-10 grid gap-8">
          <QuestionRow label="Gender" options={GENDERS} value={prefs.gender} onPick={(v) => toggle("gender", v)} />
          <QuestionRow label="Age" options={AGES} value={prefs.age} onPick={(v) => toggle("age", v)} />
          <QuestionRow label="Body type" options={BODIES} value={prefs.body_type} onPick={(v) => toggle("body_type", v)} />
          <QuestionRow label="Favorite colors" options={COLORS} multi value={prefs.colors} onPick={(v) => toggle("colors", v)} />
          <QuestionRow label="Budget per piece" options={BUDGETS} value={prefs.budget} onPick={(v) => toggle("budget", v)} />
          <QuestionRow label="Preferred style" options={STYLES} value={prefs.style} onPick={(v) => toggle("style", v)} />
          <QuestionRow label="Occasion" options={OCCASIONS} value={prefs.occasion} onPick={(v) => toggle("occasion", v)} />
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <button
            onClick={() => mut.mutate()}
            disabled={mut.isPending || !hasAnyPref}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {mut.isPending ? "Curating…" : "Curate my edit"} <ArrowUpRight className="h-4 w-4" />
          </button>
          <span className="text-xs text-muted-foreground">
            {hasAnyPref ? "Powered by Loome AI" : "Pick at least one preference above to continue"}
          </span>
        </div>

        {mut.isPending && (
          <section ref={resultRef} className="mt-16 scroll-mt-24" aria-live="polite" aria-busy="true">
            <p className="eyebrow text-muted-foreground">Your edit</p>
            <h2 className="mt-2 font-serif text-3xl">Curating your pieces…</h2>
            <p className="mt-2 max-w-xl text-sm text-foreground/70">
              Reading your answers and going through the ateliers. This usually takes a few seconds.
            </p>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="aspect-[3/4] w-full rounded-2xl bg-muted" />
                  <div className="mt-3 flex items-center justify-between gap-4">
                    <div className="h-3 w-2/3 rounded-full bg-muted" />
                    <div className="h-3 w-10 rounded-full bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {!mut.isPending && mut.isError && (
          <section ref={resultRef} className="mt-16 scroll-mt-24" aria-live="polite">
            <div className="rounded-2xl border border-border/60 bg-muted/30 p-6">
              <p className="font-serif text-lg">Your edit didn't come through</p>
              <p className="mt-2 max-w-xl text-sm text-foreground/70">
                {friendlyError(mut.error)}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => mut.mutate()}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
                >
                  <RefreshCw className="h-4 w-4" /> Retry
                </button>
                <Link to="/collections" className="text-sm underline">Browse collections instead</Link>
              </div>
            </div>
          </section>
        )}

        {!mut.isPending && !mut.isError && mut.data && (
          <section ref={resultRef} className="mt-16 scroll-mt-24" aria-live="polite">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow text-muted-foreground">Your edit</p>
                <h2 className="mt-2 font-serif text-3xl">Curated for you</h2>
                {mut.data.rationale && <p className="mt-2 max-w-xl text-sm text-foreground/70">{mut.data.rationale}</p>}
              </div>
              <button
                onClick={() => mut.mutate()}
                className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm transition hover:border-accent hover:text-accent"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Curate again
              </button>
            </div>
            {mut.data.picks.length === 0 ? (
              <div className="mt-8 rounded-2xl border border-border/60 bg-muted/30 p-6">
                <p className="font-serif text-lg">No live pieces to curate yet</p>
                <p className="mt-2 text-sm text-foreground/70">
                  Loome's ateliers haven't published pieces for these preferences. As soon as designers publish, your edit will appear here.
                  In the meantime, browse <Link to="/collections" className="underline">all collections</Link> or meet the <Link to="/designers" className="underline">designers</Link>.
                </p>
              </div>
            ) : (
              <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {mut.data.picks.map((p) => (
                  <Link key={p.id} to="/product/$id" params={{ id: p.id }} className="group block">
                    <div className="aspect-[3/4] w-full overflow-hidden rounded-2xl bg-muted">
                      {p.images?.[0] ? (
                        <img src={p.images[0]} alt={p.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                      ) : null}
                    </div>
                    <div className="mt-3 flex items-center justify-between text-sm">
                      <span className="font-serif">{p.title}</span>
                      <span className="text-foreground/70">${p.price}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

function friendlyError(error: unknown) {
  const msg = error instanceof Error ? error.message : "";
  if (/429|rate.?limit/i.test(msg)) return "Our stylist is a little busy right now. Give it a few seconds and retry.";
  if (/402|credit/i.test(msg)) return "The stylist is temporarily unavailable. Please try again shortly.";
  if (/network|fetch|timeout|failed to fetch/i.test(msg)) return "We lost the connection while curating. Check your network and retry.";
  return "Something went wrong on our side while curating your edit. Your answers are still saved — just hit retry.";
}

function QuestionRow({
  label, options, value, onPick, multi = false,
}: {
  label: string; options: string[]; value: string | string[];
  onPick: (v: string) => void; multi?: boolean;
}) {
  const isActive = (v: string) => Array.isArray(value) ? value.includes(v) : value === v;
  return (
    <div>
      <div className="eyebrow text-muted-foreground">{label}{multi && <span className="ml-2 text-[10px] normal-case tracking-normal text-foreground/50">(pick a few)</span>}</div>
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => onPick(o)}
            className={`rounded-full border px-4 py-2 text-sm transition ${
              isActive(o)
                ? "border-accent bg-accent text-accent-foreground"
                : "border-border bg-background hover:border-accent/50"
            }`}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}
