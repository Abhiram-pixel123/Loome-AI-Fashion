import { Search, Wand2, Eye, Users, Receipt, CreditCard, Scissors, MapPin, Package, Star } from 'lucide-react';

export const JOURNEY = [
  { label: 'Discover', icon: Search }, { label: 'Customize', icon: Wand2 }, { label: 'Visualize', icon: Eye }, { label: 'Match', icon: Users },
  { label: 'Quote', icon: Receipt }, { label: 'Pay', icon: CreditCard }, { label: 'Produce', icon: Scissors }, { label: 'Track', icon: MapPin },
  { label: 'Deliver', icon: Package }, { label: 'Review', icon: Star },
];

/** The LOOME core journey, shown across the product. `active` highlights the current step. */
export function JourneyStrip({ active, compact }: { active?: string; compact?: boolean }) {
  return (
    <ol className="flex items-center gap-1 overflow-x-auto pb-1 text-[11px]" aria-label="LOOME journey">
      {JOURNEY.map((s, i) => {
        const on = s.label === active;
        return (
          <li key={s.label} className="flex shrink-0 items-center gap-1">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ${on ? 'bg-ink text-paper' : 'text-muted'}`} aria-current={on ? 'step' : undefined}>
              {!compact && <s.icon className="h-3 w-3" aria-hidden />}{s.label}
            </span>
            {i < JOURNEY.length - 1 && <span className="text-line" aria-hidden>—</span>}
          </li>
        );
      })}
    </ol>
  );
}
