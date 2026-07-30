import { CheckCircle2, Crown, Gem, Hammer, Sparkles, Star, Trophy, Truck } from "lucide-react";

export const BADGE_META: Record<string, { label: string; icon: React.ComponentType<any>; tint: string }> = {
  verified_seller:    { label: "Verified Seller",   icon: CheckCircle2, tint: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20" },
  top_rated:          { label: "Top Rated",         icon: Star,         tint: "bg-amber-500/10 text-amber-700 border-amber-500/20" },
  premium_boutique:   { label: "Premium Boutique",  icon: Crown,        tint: "bg-purple-500/10 text-purple-700 border-purple-500/20" },
  handmade_expert:    { label: "Handmade Expert",   icon: Hammer,       tint: "bg-orange-500/10 text-orange-700 border-orange-500/20" },
  fast_delivery:      { label: "Fast Delivery",     icon: Truck,        tint: "bg-sky-500/10 text-sky-700 border-sky-500/20" },
  trending_designer:  { label: "Trending Designer", icon: Sparkles,     tint: "bg-pink-500/10 text-pink-700 border-pink-500/20" },
  premium_partner:    { label: "Premium Partner",   icon: Gem,          tint: "bg-indigo-500/10 text-indigo-700 border-indigo-500/20" },
  best_seller:        { label: "Best Seller",       icon: Trophy,       tint: "bg-yellow-500/10 text-yellow-700 border-yellow-500/20" },
};

export const ALL_BADGES = Object.keys(BADGE_META) as (keyof typeof BADGE_META)[];

export function SellerBadge({ badge, size = "sm" }: { badge: string; size?: "sm" | "md" }) {
  const meta = BADGE_META[badge];
  if (!meta) return null;
  const Icon = meta.icon;
  const cls = size === "md"
    ? "px-3 py-1 text-xs"
    : "px-2 py-0.5 text-[10px]";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border ${meta.tint} ${cls} font-medium tracking-wide uppercase`}>
      <Icon className="h-3 w-3" /> {meta.label}
    </span>
  );
}

export function SellerBadgeRow({ badges }: { badges: string[] }) {
  if (!badges?.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {badges.map((b) => <SellerBadge key={b} badge={b} />)}
    </div>
  );
}
