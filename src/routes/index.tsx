import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { ArrowUpRight } from "lucide-react";
import hero from "@/assets/hero.jpg";
import catSuits from "@/assets/cat-suits.jpg";
import catOccasion from "@/assets/cat-occasion.jpg";
import catLeather from "@/assets/cat-leather.jpg";
import catCasual from "@/assets/cat-casual.jpg";

const SITE = "https://loom-fashion-ai.lovable.app";
const HOME_TITLE = "Loome — Independent Fashion, Curated";
const HOME_DESC = "Discover pieces made by independent tailors, designers and small fashion houses. Small-batch, made-to-measure, and delivered with intention.";

export const Route = createFileRoute("/")({
  component: Home,
  head: () => ({
    meta: [
      { title: HOME_TITLE },
      { name: "description", content: HOME_DESC },
      { property: "og:title", content: HOME_TITLE },
      { property: "og:description", content: HOME_DESC },
      { property: "og:url", content: `${SITE}/` },
      { property: "og:type", content: "website" },
      { property: "og:image", content: `${SITE}${hero}` },
      { name: "twitter:title", content: HOME_TITLE },
      { name: "twitter:description", content: HOME_DESC },
      { name: "twitter:image", content: `${SITE}${hero}` },
    ],
    links: [
      { rel: "canonical", href: `${SITE}/` },
      { rel: "preload", as: "image", href: hero, fetchpriority: "high" } as unknown as { rel: string; href: string },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Loome",
          url: SITE,
          potentialAction: {
            "@type": "SearchAction",
            target: `${SITE}/collections?q={search_term_string}`,
            "query-input": "required name=search_term_string",
          },
        }),
      },
    ],
  }),
});

const categories = [
  { name: "Tailoring", img: catSuits, count: "128 pieces" },
  { name: "Occasion", img: catOccasion, count: "76 pieces" },
  { name: "Leather & Accessories", img: catLeather, count: "94 pieces" },
  { name: "Everyday", img: catCasual, count: "212 pieces" },
];

const editorial = [
  { eyebrow: "Chapter 01", title: "The quiet return of the linen suit", body: "Warm-weather tailoring, reimagined by four independent ateliers." },
  { eyebrow: "Chapter 02", title: "A softer kind of luxury", body: "Made-to-measure without the ceremony. Meet the makers." },
];

function Home() {
  return (
    <div className="min-h-screen">
      <SiteHeader />

      <main>
      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8 lg:pt-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-6 lg:pt-12">
            <p className="eyebrow text-accent">Spring / Summer Edit</p>
            <h1 className="mt-5 font-serif text-5xl leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Fashion made<br />
              <em className="text-accent">by hand</em>,<br />
              worn with meaning.
            </h1>
            <p className="mt-6 max-w-md text-base text-foreground/75">
              Loome connects you with independent tailors, designers and small fashion houses.
              Each piece is made in small runs, or to your measure.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/collections" className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition hover:bg-primary/90">
                Explore the edit <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link to="/designers" className="inline-flex items-center gap-2 rounded-full border border-border px-6 py-3 text-sm hover:bg-secondary">
                Meet the makers
              </Link>
            </div>
            <dl className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-border pt-6">
              <Stat k="240+" v="Independent ateliers" />
              <Stat k="38" v="Cities represented" />
              <Stat k="100%" v="Small-batch, no waste" />
            </dl>
          </div>
          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl bg-muted">
              <img
                src={hero}
                alt="Editorial photo of a handmade linen suit by an independent atelier"
                width={1600}
                height={1200}
                fetchPriority="high"
                decoding="async"
                className="h-[520px] w-full object-cover sm:h-[640px]"
              />
              <div className="absolute bottom-5 left-5 rounded-full bg-background/90 px-4 py-2 text-xs backdrop-blur">
                <span className="eyebrow text-accent">Featured</span>
                <span className="ml-2">Atelier Mira · Lisbon</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between">
          <div>
            <p className="eyebrow text-muted-foreground">Browse</p>
            <h2 className="mt-2 font-serif text-3xl sm:text-4xl">The house categories</h2>
          </div>
          <Link to="/collections" className="hidden text-sm hover:text-accent sm:inline">All collections →</Link>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((c) => (
            <Link key={c.name} to="/collections" className="group relative block overflow-hidden rounded-2xl bg-muted">
              <img src={c.img} alt={`${c.name} category — small-batch pieces on Loome`} loading="lazy" width={800} height={800} className="aspect-square w-full object-cover transition duration-700 group-hover:scale-105" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/70 to-transparent p-5 text-cream">
                <div className="font-serif text-xl">{c.name}</div>
                <div className="mt-1 text-xs opacity-80">{c.count}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* AI Stylist + Occasions band */}
      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-3">
          <Link to="/stylist" className="group relative flex flex-col justify-between overflow-hidden rounded-3xl bg-ink p-8 text-cream lg:col-span-2">
            <div>
              <p className="eyebrow text-accent">New · AI Personal Stylist</p>
              <h3 className="mt-3 font-serif text-3xl sm:text-4xl leading-tight">
                Answer seven prompts.<br />Wear pieces made just for you.
              </h3>
              <p className="mt-3 max-w-md text-sm text-cream/70">
                Our stylist reads your gender, body, colors, budget and occasion — then curates a private edit from independent ateliers.
              </p>
            </div>
            <span className="mt-8 inline-flex items-center gap-2 text-sm">
              Try the stylist <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </span>
          </Link>
          <Link to="/occasions" className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-border bg-card p-8 transition hover:border-accent/40">
            <div>
              <p className="eyebrow text-accent">Shop by occasion</p>
              <h3 className="mt-3 font-serif text-3xl leading-tight">Wedding · Office · Party · Vacation</h3>
              <p className="mt-3 text-sm text-muted-foreground">
                Curated edits for the moments you're actually dressing for.
              </p>
            </div>
            <span className="mt-8 inline-flex items-center gap-2 text-sm">
              Enter <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </span>
          </Link>
        </div>
      </section>

      {/* Editorial */}
      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-2">
          {editorial.map((e) => (
            <article key={e.title} className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-8 transition hover:border-accent/40 sm:p-10">
              <div>
                <p className="eyebrow text-accent">{e.eyebrow}</p>
                <h3 className="mt-4 font-serif text-3xl leading-tight">{e.title}</h3>
                <p className="mt-4 max-w-md text-sm text-muted-foreground">{e.body}</p>
              </div>
              <div className="mt-8 inline-flex items-center gap-2 text-sm">
                Read the story <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Sell CTA */}
      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl bg-ink px-6 py-14 text-cream sm:px-14 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="eyebrow text-accent">For makers</p>
              <h2 className="mt-4 font-serif text-4xl sm:text-5xl">Open a studio on Loome.</h2>
              <p className="mt-4 max-w-md text-sm text-cream/70">
                Reach clients who value how things are made. Manage listings, orders, and made-to-measure enquiries in one place.
              </p>
            </div>
            <div className="lg:justify-self-end">
              <Link to="/auth" className="inline-flex items-center gap-2 rounded-full bg-accent px-7 py-3.5 text-sm font-medium text-accent-foreground hover:opacity-90">
                Apply to sell <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="font-serif text-2xl">{k}</dt>
      <dd className="mt-1 text-xs text-foreground/70">{v}</dd>
    </div>
  );
}
