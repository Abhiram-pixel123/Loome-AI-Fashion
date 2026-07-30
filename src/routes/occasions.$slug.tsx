import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { listProductsByOccasion } from "@/lib/features.functions";
import { OCCASIONS } from "./occasions";

export const Route = createFileRoute("/occasions/$slug")({
  component: OccasionPage,
  loader: ({ params }) => {
    const o = OCCASIONS.find((x) => x.slug === params.slug);
    if (!o) throw notFound();
    return { occasion: o };
  },
  head: ({ loaderData }) => {
    const label = loaderData?.occasion.label ?? "Occasion";
    const title = `${label} edit — Loome`;
    const desc = `${label} pieces from independent ateliers on Loome.`;
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
      ],
    };
  },
});

function OccasionPage() {
  const { slug } = Route.useParams();
  const { occasion } = Route.useLoaderData();
  const { data: products, isLoading } = useQuery({
    queryKey: ["occasion", slug],
    queryFn: () => listProductsByOccasion({ data: { slug } }),
  });

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 pt-10 pb-24 sm:px-6 lg:px-8 lg:pt-16">
        <Link to="/occasions" className="text-xs text-muted-foreground hover:text-foreground">← All occasions</Link>
        <p className="eyebrow text-accent mt-6">{slug}</p>
        <h1 className="mt-3 font-serif text-4xl sm:text-5xl">{occasion.label}</h1>
        <p className="mt-3 max-w-lg text-sm text-foreground/70">{occasion.blurb}</p>

        {isLoading ? (
          <p className="mt-16 text-sm text-muted-foreground">Loading pieces…</p>
        ) : !products?.length ? (
          <div className="mt-16 rounded-2xl border border-border bg-card p-10 text-center">
            <p className="font-serif text-2xl">No pieces tagged yet</p>
            <p className="mt-2 text-sm text-muted-foreground">Ateliers are still tagging their edits. Meanwhile, browse the full catalog.</p>
            <Link to="/collections" className="mt-6 inline-flex rounded-full bg-primary px-6 py-2.5 text-sm text-primary-foreground hover:bg-primary/90">
              Browse collections
            </Link>
          </div>
        ) : (
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <Link key={p.id} to="/product/$id" params={{ id: p.id }} className="group block">
                <div className="aspect-[3/4] w-full overflow-hidden rounded-2xl bg-muted">
                  {p.images?.[0] ? (
                    <img src={p.images[0]} alt={p.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  ) : null}
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="font-serif">{p.title}</span>
                  <span className="text-foreground/70">${p.price}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
