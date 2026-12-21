import { Link } from 'react-router';
import { Heart, Clock, Sparkles } from 'lucide-react';
import clsx from 'clsx';
import type { ProductCard as P } from '../types';
import { money } from '../lib/format';
import { ProductImage } from './ProductImage';
import { Stars, VerifiedBadge } from './ui/Misc';
import { useFavorites } from '../hooks/useFavorites';

export function ProductCard({ p }: { p: P }) {
  const fav = useFavorites();
  const isFav = fav.ids.has(p.id);
  return (
    <article className="group relative">
      <Link to={`/products/${p.slug}`} className="block">
        <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-paper-2">
          <ProductImage url={p.images[0]?.url} alt={p.images[0]?.alt || p.title} className="transition duration-700 group-hover:scale-[1.04]" />
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {p.isCustomizable && <span className="inline-flex items-center gap-1 rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-medium text-ink backdrop-blur"><Sparkles className="h-3 w-3" />Customizable</span>}
          </div>
        </div>
        <div className="mt-3 space-y-1 px-0.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-sans text-sm font-medium leading-snug text-ink">{p.title}</h3>
            <p className="shrink-0 text-sm font-semibold tabular-nums">{money(p.basePrice)}</p>
          </div>
          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
            <span className="text-ink-2">{p.seller.businessName}</span>· {p.seller.city}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5">
            <Stars value={p.ratingAvg} count={p.ratingCount} />
            <span className="inline-flex items-center gap-1 text-[11px] text-muted"><Clock className="h-3 w-3" />{p.productionDays}d to make</span>
            {p.seller.isVerified && <VerifiedBadge compact />}
          </div>
        </div>
      </Link>
      <button
        onClick={() => fav.toggle(p.id)}
        aria-label={isFav ? `Remove ${p.title} from favorites` : `Save ${p.title} to favorites`}
        aria-pressed={isFav}
        className="absolute right-3 top-3 rounded-full bg-white/85 p-2 backdrop-blur transition hover:bg-white"
      >
        <Heart className={clsx('h-4 w-4', isFav ? 'fill-oxblood text-oxblood' : 'text-ink')} />
      </button>
    </article>
  );
}

export function ProductGrid({ items }: { items: P[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 xl:grid-cols-4">
      {items.map((p) => <ProductCard key={p.id} p={p} />)}
    </div>
  );
}
