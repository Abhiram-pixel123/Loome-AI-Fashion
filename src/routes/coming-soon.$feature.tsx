import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { Sparkles } from "lucide-react";

const CATALOG: Record<string, { label: string; blurb: string }> = {
  wardrobe:        { label: "AI Wardrobe",              blurb: "Upload your closet — get outfit combinations, gap analysis, and Loome pieces that complete the picture." },
  "tailor-match":  { label: "Tailor Match AI",          blurb: "Describe what you need. Verified ateliers send quotations. You pick the best." },
  "design-your-own": { label: "Design Your Own Outfit", blurb: "Choose fabric, color, neck, sleeve, embroidery. Your brief goes straight to the maker." },
  community:       { label: "Community Feed",           blurb: "Share outfits, comment on styling, follow creators — a fashion social layer inside Loome." },
  rewards:         { label: "Rewards & Loyalty",        blurb: "Points, badges, referrals and milestone gifts. Redeemable across the marketplace." },
  size:            { label: "Smart Size Recommendation", blurb: "Height, weight, chest, waist, shoulder — get a Recommended Size badge on every product." },
  sustainability:  { label: "Sustainability Score",     blurb: "Carbon, waste, materials and provenance surfaced as badges on every listing." },
  "seller-levels": { label: "Seller Level Progression", blurb: "Starter → Bronze → Silver → Gold → Platinum → Elite. Unlock ranking, commission and support benefits." },
  "demand-ai":     { label: "AI Demand Prediction",     blurb: "Trending colors, categories and seasons — pushed to seller dashboards." },
  inventory:       { label: "Smart Inventory Prediction", blurb: "Low-stock and restock alerts, tuned to your sell-through rate." },
  "business-score":{ label: "Business Health Score",    blurb: "Revenue, ratings, delivery, returns — one score with AI suggestions to grow." },
  "ai-photography":{ label: "AI Product Photography",   blurb: "Upload a snapshot, get a premium listing photo with clean lighting and background." },
  assistant:       { label: "AI Fashion Assistant",     blurb: "A floating concierge on every page. Ask, and Loome recommends pieces, designers and edits." },
};

export const Route = createFileRoute("/coming-soon/$feature")({
  component: ComingSoon,
  head: ({ params }) => {
    const meta = CATALOG[params.feature] ?? { label: "Coming soon", blurb: "" };
    const title = `${meta.label} — Coming soon · Loome`;
    return {
      meta: [
        { title },
        { name: "description", content: meta.blurb },
        { name: "robots", content: "noindex" },
      ],
    };
  },
});

function ComingSoon() {
  const { feature } = Route.useParams();
  const meta = CATALOG[feature] ?? { label: "Coming soon", blurb: "This feature is in the atelier." };
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto flex max-w-3xl flex-col items-center px-4 pt-20 pb-24 text-center sm:px-6 lg:px-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/5 px-3 py-1 text-xs text-accent">
          <Sparkles className="h-3 w-3" /> In the atelier
        </div>
        <h1 className="mt-6 font-serif text-4xl sm:text-5xl leading-tight">{meta.label}</h1>
        <p className="mt-4 max-w-xl text-sm text-foreground/70">{meta.blurb}</p>
        <p className="mt-8 text-xs uppercase tracking-widest text-muted-foreground">Landing later this season</p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link to="/collections" className="rounded-full bg-primary px-6 py-2.5 text-sm text-primary-foreground hover:bg-primary/90">Browse pieces</Link>
          <Link to="/stylist" className="rounded-full border border-border px-6 py-2.5 text-sm hover:bg-secondary">Try the stylist</Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
