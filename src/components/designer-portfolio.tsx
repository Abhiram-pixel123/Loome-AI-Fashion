import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getPublicPortfolio } from "@/lib/portfolio.functions";
import { SellerBadgeRow } from "@/components/seller-badges";
import { Award, Clock, Gauge, Globe, Instagram, PackageCheck, Star } from "lucide-react";

export function DesignerPortfolio({ id }: { id: string }) {
  const fn = useServerFn(getPublicPortfolio);
  const { data } = useQuery({
    queryKey: ["portfolio", id],
    queryFn: () => fn({ data: { id } }),
    staleTime: 60_000,
  });
  if (!data) return null;

  const social = (data.social_links ?? {}) as Record<string, string>;
  const hasStats =
    data.years_experience || data.response_time_mins || data.completion_rate || data.delivery_success_rate;

  return (
    <>
      {(data.story || hasStats) && (
        <section className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="rounded-3xl border border-border bg-card p-8 lg:col-span-2">
            <h2 className="font-serif text-2xl">About the designer</h2>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-foreground/80">
              {data.story || data.bio || "This maker hasn't written their story yet."}
            </p>
            {data.specializations.length > 0 && (
              <div className="mt-6">
                <div className="eyebrow text-muted-foreground">Specializations</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {data.specializations.map((s) => (
                    <span key={s} className="rounded-full border border-border px-3 py-1 text-xs">{s}</span>
                  ))}
                </div>
              </div>
            )}
            {data.certifications.length > 0 && (
              <div className="mt-6">
                <div className="eyebrow text-muted-foreground">Certifications</div>
                <ul className="mt-2 space-y-1 text-sm text-foreground/80">
                  {data.certifications.map((c) => (
                    <li key={c} className="inline-flex items-center gap-2"><Award className="h-3.5 w-3.5 text-accent" /> {c}</li>
                  ))}
                </ul>
              </div>
            )}
            {data.badges.length > 0 && <div className="mt-6"><SellerBadgeRow badges={data.badges} /></div>}
            {(social.instagram || social.website) && (
              <div className="mt-6 flex flex-wrap gap-4 text-sm">
                {social.instagram && (
                  <a href={social.instagram} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-accent">
                    <Instagram className="h-4 w-4" /> Instagram
                  </a>
                )}
                {social.website && (
                  <a href={social.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-accent">
                    <Globe className="h-4 w-4" /> Website
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
            <Stat icon={<Clock className="h-4 w-4" />} label="Avg. response" value={data.response_time_mins ? `${data.response_time_mins} min` : "—"} />
            <Stat icon={<Gauge className="h-4 w-4" />} label="Completion rate" value={`${Math.round(Number(data.completion_rate))}%`} />
            <Stat icon={<PackageCheck className="h-4 w-4" />} label="Delivery success" value={`${Math.round(Number(data.delivery_success_rate))}%`} />
            <Stat icon={<Award className="h-4 w-4" />} label="Seller level" value={String(data.seller_level).replace("_", " ")} />
            {data.years_experience ? (
              <Stat icon={<Award className="h-4 w-4" />} label="Experience" value={`${data.years_experience} yrs`} />
            ) : null}
          </div>
        </section>
      )}

      {data.intro_video_url && (
        <section className="mt-8 rounded-3xl border border-border bg-card p-6 sm:p-8">
          <h2 className="font-serif text-2xl">Meet the maker</h2>
          <video src={data.intro_video_url} controls playsInline className="mt-4 w-full max-w-2xl rounded-2xl border border-border" />
        </section>
      )}

      {data.gallery_urls.length > 0 && (
        <section className="mt-12">
          <h2 className="font-serif text-2xl">Previous work</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {data.gallery_urls.map((u, i) => (
              <img key={u + i} src={u} alt={`${data.store_name} previous work ${i + 1}`} loading="lazy" className="aspect-[4/5] w-full rounded-xl object-cover" />
            ))}
          </div>
        </section>
      )}

      {data.reviews.length > 0 && (
        <section className="mt-12">
          <h2 className="font-serif text-2xl">Customer reviews</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.reviews.map((r) => (
              <div key={r.id} className="rounded-2xl border border-border bg-card p-5">
                <div className="flex items-center gap-1 text-accent">
                  {Array.from({ length: r.rating }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-current" />
                  ))}
                </div>
                <p className="mt-3 text-sm text-foreground/80">{r.comment || "No written note."}</p>
                <div className="mt-3 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 text-muted-foreground">{icon}<span className="text-[10px] uppercase tracking-widest">{label}</span></div>
      <div className="mt-2 font-serif text-2xl capitalize">{value}</div>
    </div>
  );
}
