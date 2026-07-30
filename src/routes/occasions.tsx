import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { ArrowUpRight } from "lucide-react";

const TITLE = "Shop by Occasion — Loome";
const DESC = "Curated edits for weddings, office days, festivals, parties, college, and getaways — made by independent ateliers.";

export const OCCASIONS = [
  { slug: "wedding", label: "Wedding", blurb: "Ceremonial pieces, heirloom-quality." },
  { slug: "party", label: "Party", blurb: "After-dark cuts, considered drama." },
  { slug: "office", label: "Office", blurb: "Tailoring you'll actually wear." },
  { slug: "casual", label: "Casual", blurb: "Off-duty, never off-hand." },
  { slug: "college", label: "College", blurb: "Everyday pieces with a point of view." },
  { slug: "festival", label: "Festival", blurb: "Textural, expressive, ready to move." },
  { slug: "vacation", label: "Vacation", blurb: "Made for warmer air." },
];

export const Route = createFileRoute("/occasions")({
  component: OccasionsIndex,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
    ],
  }),
});

function OccasionsIndex() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 pt-10 pb-24 sm:px-6 lg:px-8 lg:pt-16">
        <div className="max-w-xl">
          <p className="eyebrow text-accent">Occasion</p>
          <h1 className="mt-4 font-serif text-4xl sm:text-5xl">Shop for the moment.</h1>
          <p className="mt-4 text-sm text-foreground/70">
            From ceremony to sabbatical — curated edits pulled from every atelier on Loome.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {OCCASIONS.map((o) => (
            <Link
              key={o.slug}
              to="/occasions/$slug"
              params={{ slug: o.slug }}
              className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-8 transition hover:border-accent/40"
            >
              <div>
                <p className="eyebrow text-muted-foreground">{o.slug}</p>
                <h3 className="mt-3 font-serif text-2xl">{o.label}</h3>
                <p className="mt-3 text-sm text-foreground/70">{o.blurb}</p>
              </div>
              <div className="mt-8 inline-flex items-center gap-2 text-sm">
                Enter the edit <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
