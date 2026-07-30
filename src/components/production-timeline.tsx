import { Check, Loader2 } from "lucide-react";
import { PRODUCTION_STAGES, stageIndex } from "@/lib/production-stages";

export type TimelineEvent = { id: string; stage: string; note: string | null; created_at: string };

export function ProductionTimeline({
  currentStage,
  events = [],
  compact,
}: {
  currentStage: string;
  events?: TimelineEvent[];
  compact?: boolean;
}) {
  const current = stageIndex(currentStage);
  const byStage = new Map(events.map((e) => [e.stage, e]));

  return (
    <ol className={compact ? "space-y-2" : "space-y-4"}>
      {PRODUCTION_STAGES.map((s, i) => {
        const done = i < current;
        const active = i === current;
        const ev = byStage.get(s.key);
        return (
          <li key={s.key} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                  done
                    ? "border-accent bg-accent text-accent-foreground"
                    : active
                      ? "border-accent bg-accent/10 text-accent"
                      : "border-border bg-background text-muted-foreground"
                }`}
              >
                {done ? <Check className="h-3 w-3" /> : active ? <Loader2 className="h-3 w-3 animate-spin" /> : i + 1}
              </span>
              {i < PRODUCTION_STAGES.length - 1 && (
                <span className={`w-px flex-1 ${done ? "bg-accent/50" : "bg-border"}`} style={{ minHeight: compact ? 10 : 18 }} />
              )}
            </div>
            <div className="pb-1">
              <div className={`text-sm ${active ? "font-medium text-foreground" : done ? "text-foreground/80" : "text-muted-foreground"}`}>
                {s.label}
              </div>
              {ev && (
                <div className="text-xs text-muted-foreground">
                  {new Date(ev.created_at).toLocaleString()}
                  {ev.note ? ` — ${ev.note}` : ""}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function StageChip({ stage }: { stage: string }) {
  const i = stageIndex(stage);
  const pct = Math.round(((i + 1) / PRODUCTION_STAGES.length) * 100);
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-secondary px-3 py-1 text-xs">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-border">
        <span className="block h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </span>
      {PRODUCTION_STAGES[Math.max(0, i)]?.label}
    </span>
  );
}
