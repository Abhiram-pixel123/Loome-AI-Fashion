import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { listPublicSellers } from "@/lib/public-directory.functions";
import { BadgeCheck, MapPin } from "lucide-react";

const SITE = "https://loom-fashion-ai.lovable.app";
const TITLE = "Designers & Independent Ateliers | Loome";
const DESC = "Meet the independent tailors, designers and small fashion houses selling on Loome — verified makers offering small-batch and made-to-measure pieces.";

const sellersQuery = queryOptions({
  queryKey: ["public-sellers"],
  queryFn: () => listPublicSellers(),
  staleTime: 60_000,
});

export const Route = createFileRoute("/designers")({
  loader: ({ context }) => context.queryClient.ensureQueryData(sellersQuery),
  component: Designers,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:url", content: `${SITE}/designers` },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: `${SITE}/designers` }],
  }),
  errorComponent: ({ error }) => <div className="p-10 text-sm">{error.message}</div>,
});

function Designers() {
  const { data: makers } = useSuspenseQuery(sellersQuery);
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <p className="eyebrow text-accent">The makers</p>
        <h1 className="mt-3 font-serif text-5xl">Designers on Loome</h1>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Independent ateliers, verified by our team. Every listing is small-batch or made to your measure.
        </p>

        {makers.length === 0 ? (
          <div className="mt-16 rounded-2xl border border-border bg-card p-10 text-center">
            <p className="font-serif text-2xl">Ateliers coming soon.</p>
            <p className="mt-2 text-sm text-muted-foreground">
              The first makers are being onboarded. Check back shortly.
            </p>
          </div>
        ) : (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {makers.map((m) => (
              <Link
                key={m.user_id}
                to="/designers/$id"
                params={{ id: m.user_id }}
                preload="intent"
                className="group rounded-2xl border border-border bg-card p-6 transition hover:border-accent/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="font-serif text-2xl leading-tight">{m.store_name}</div>
                  {m.verified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-medium text-accent">
                      <BadgeCheck className="h-3 w-3" /> Verified
                    </span>
                  )}
                </div>
                {m.location && (
                  <div className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3 w-3" /> {m.location}
                  </div>
                )}
                <div className="mt-4 text-sm">{m.specialty ?? m.bio ?? "Independent atelier"}</div>
                <div className="mt-6 text-sm text-accent group-hover:underline">Visit studio →</div>
              </Link>
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
