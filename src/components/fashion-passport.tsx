import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getProductPassport, type Passport } from "@/lib/passport.functions";
import { BadgeCheck, Leaf, Scissors, Shield, Sprout, WashingMachine } from "lucide-react";

export function FashionPassport({ productId, designer }: { productId: string; designer?: string | null }) {
  const fetchPassport = useServerFn(getProductPassport);
  const { data, isLoading } = useQuery({
    queryKey: ["passport", productId],
    queryFn: () => fetchPassport({ data: { product_id: productId } }),
  });

  if (isLoading) {
    return <div className="mt-12 h-40 animate-pulse rounded-2xl border border-border bg-secondary/40" />;
  }

  const p = data as Passport | null;

  return (
    <section aria-labelledby="passport-heading" className="mt-12 rounded-2xl border border-border bg-card p-6 sm:p-8">
      <p className="eyebrow text-accent inline-flex items-center gap-2">
        <Shield className="h-3 w-3" /> Digital Fashion Passport
      </p>
      <h2 id="passport-heading" className="mt-3 font-serif text-2xl sm:text-3xl">
        Every thread, accounted for.
      </h2>

      {!p ? (
        <p className="mt-3 max-w-prose text-sm text-muted-foreground">
          This maker hasn't published a passport for this piece yet. Passports record fabric origin, manufacturing,
          authenticity, care and repair history — ask the atelier for the details in the meantime.
        </p>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Fact icon={<BadgeCheck className="h-4 w-4" />} label="Designer" value={designer ?? "Independent maker"} />
            <Fact icon={<Sprout className="h-4 w-4" />} label="Fabric origin" value={p.fabric_origin} />
            <Fact icon={<Scissors className="h-4 w-4" />} label="Composition" value={p.fabric_composition} />
            <Fact icon={<Scissors className="h-4 w-4" />} label="Mill" value={p.mill} />
            <Fact icon={<Sprout className="h-4 w-4" />} label="Made in" value={p.made_in} />
            <Fact icon={<Scissors className="h-4 w-4" />} label="Technique" value={p.technique} />
            <Fact
              icon={<Scissors className="h-4 w-4" />}
              label="Production time"
              value={p.production_days ? `${p.production_days} days` : null}
            />
            <Fact icon={<Shield className="h-4 w-4" />} label="Authenticity code" value={p.authenticity_code} mono />
            <Fact
              icon={<Leaf className="h-4 w-4" />}
              label="Sustainability score"
              value={p.eco_score != null ? `${p.eco_score}/100` : null}
            />
          </div>

          {(p.care_instructions || p.sustainability_notes) && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {p.care_instructions && (
                <Panel icon={<WashingMachine className="h-4 w-4" />} title="Care">
                  {p.care_instructions}
                </Panel>
              )}
              {p.sustainability_notes && (
                <Panel icon={<Leaf className="h-4 w-4" />} title="Sustainability">
                  {p.sustainability_notes}
                </Panel>
              )}
            </div>
          )}

          <div className="mt-6">
            <div className="eyebrow text-muted-foreground">Repair history</div>
            {p.repair_history.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                No repairs logged. Loome pieces are made to be mended — repairs recorded here stay with the garment.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {p.repair_history.map((r, i) => (
                  <li key={i} className="rounded-lg border border-border/70 p-3 text-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-medium">{r.type}</span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(r.date).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}
                      </span>
                    </div>
                    {r.note && <p className="mt-1 text-muted-foreground">{r.note}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function Fact({ icon, label, value, mono }: { icon: React.ReactNode; label: string; value: string | null; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-border/70 bg-secondary/30 p-4">
      <div className="eyebrow inline-flex items-center gap-2 text-muted-foreground">
        {icon} {label}
      </div>
      <div className={`mt-1.5 text-sm ${mono ? "font-mono tracking-wider" : ""}`}>{value ?? "—"}</div>
    </div>
  );
}

function Panel({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border/70 p-4">
      <div className="eyebrow inline-flex items-center gap-2 text-muted-foreground">
        {icon} {title}
      </div>
      <p className="mt-2 whitespace-pre-line text-sm text-foreground/80">{children}</p>
    </div>
  );
}
