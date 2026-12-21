import { Link } from 'react-router';
import { MapPin, Clock } from 'lucide-react';
import type { Designer } from '../types';
import { money, titleCase } from '../lib/format';
import { Avatar, ProductImage } from './ProductImage';
import { Badge, Stars, VerifiedBadge } from './ui/Misc';

export const LOAD_LABEL = { available: ['Taking orders', 'green'], busy: ['Busy · longer queue', 'amber'], full: ['At capacity', 'red'], paused: ['Paused', 'neutral'] } as const;

export function DesignerCard({ d }: { d: Designer }) {
  const load = d.load ? LOAD_LABEL[d.load.level] : null;
  return (
    <Link to={`/designers/${d.slug}`} className="card group block overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lift">
      <div className="grid h-36 grid-cols-3 gap-0.5 bg-paper-2">
        {(d.portfolio ?? []).slice(0, 3).map((p, i) => (
          <div key={i} className="overflow-hidden"><ProductImage url={p.imageUrl} alt={p.title} className="transition duration-700 group-hover:scale-105" /></div>
        ))}
      </div>
      <div className="p-5">
        <div className="flex items-center gap-3">
          <Avatar url={d.avatarUrl} name={d.businessName} className="-mt-10 h-12 w-12 border-4 border-white text-lg" />
          <div className="min-w-0">
            <h3 className="truncate font-sans text-[15px] font-semibold">{d.businessName}</h3>
            <p className="text-xs text-muted">{titleCase(d.sellerType)} · {d.experienceYears} yrs</p>
          </div>
        </div>
        {d.tagline && <p className="mt-3 line-clamp-2 text-sm text-ink-2">{d.tagline}</p>}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {d.specializations.slice(0, 3).map((s) => <Badge key={s}>{s}</Badge>)}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{d.city}</span>
          <Stars value={d.ratingAvg} count={d.ratingCount} />
          <span>From <span className="font-medium text-ink">{money(d.startingPrice)}</span></span>
        </div>
        <div className="mt-2 flex items-center justify-between text-xs">
          {d.isVerified ? <VerifiedBadge /> : <span />}
          <span className="inline-flex items-center gap-2">
            {d.capacity && <span className="inline-flex items-center gap-1 text-muted"><Clock className="h-3 w-3" />~{d.capacity.avgProductionDays}d</span>}
            {load && <Badge tone={load[1]}>{load[0]}</Badge>}
          </span>
        </div>
      </div>
    </Link>
  );
}
