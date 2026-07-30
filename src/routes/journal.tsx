import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-header";

const SITE = "https://loom-fashion-ai.lovable.app";
const TITLE = "Journal — Notes from the Atelier | Loome";
const DESC = "Stories from independent tailors and designers on Loome — craft, process, and the quiet art of making clothes by hand.";

export const Route = createFileRoute("/journal")({
  component: Journal,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:url", content: `${SITE}/journal` },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: `${SITE}/journal` }],
  }),
});

const stories = [
  { title: "The quiet return of the linen suit", excerpt: "Warm-weather tailoring, reimagined by four independent ateliers." },
  { title: "A softer kind of luxury", excerpt: "Made-to-measure without the ceremony — meet the makers." },
  { title: "The measure of a good shirt", excerpt: "Studio Nord's founder on pattern, proportion, and patience." },
];

function Journal() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <p className="eyebrow text-accent">Journal</p>
        <h1 className="mt-3 font-serif text-5xl">Notes from the atelier</h1>
        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {stories.map((s, i) => (
            <article key={i} className="rounded-2xl border border-border bg-card p-8">
              <p className="eyebrow text-muted-foreground">Chapter 0{i+1}</p>
              <h2 className="mt-3 font-serif text-2xl leading-tight">{s.title}</h2>
              <p className="mt-3 text-sm text-muted-foreground">{s.excerpt}</p>
              <div className="mt-6 text-sm text-accent hover:underline">Read →</div>
            </article>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
