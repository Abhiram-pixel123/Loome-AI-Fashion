import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getPublicSellersByIds, listPublishedProducts } from "@/lib/public-directory.functions";
import catSuits from "@/assets/cat-suits.jpg";
import catOccasion from "@/assets/cat-occasion.jpg";
import catLeather from "@/assets/cat-leather.jpg";
import catCasual from "@/assets/cat-casual.jpg";

const FALLBACKS = [catSuits, catOccasion, catLeather, catCasual];

type Row = { id: string; title: string; price: number; images: string[]; seller_id: string; store_name: string | null };

const listQuery = queryOptions({
  queryKey: ["collections", "published"],
  queryFn: async (): Promise<Row[]> => {
    const products = await listPublishedProducts();
    if (!products?.length) return [];
    const ids = Array.from(new Set(products.map((p) => p.seller_id)));
    const sellers = await getPublicSellersByIds({ data: { ids } });
    const map = Object.fromEntries(sellers.map((s) => [s.user_id, s.store_name]));
    return products.map((p) => ({ ...p, store_name: map[p.seller_id] ?? null }));
  },
});

const SITE = "https://loom-fashion-ai.lovable.app";
const COL_TITLE = "Collections — Loome";
const COL_DESC = "Browse small-run pieces from independent ateliers on Loome. Made-to-measure tailoring, occasion wear, leather goods and more.";

export const Route = createFileRoute("/collections")({
  loader: ({ context }) => context.queryClient.ensureQueryData(listQuery),
  component: Collections,
  head: () => ({
    meta: [
      { title: COL_TITLE },
      { name: "description", content: COL_DESC },
      { property: "og:title", content: COL_TITLE },
      { property: "og:description", content: COL_DESC },
      { property: "og:url", content: `${SITE}/collections` },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: `${SITE}/collections` }],
  }),
  errorComponent: ({ error }) => <div className="p-10 text-sm">{error.message}</div>,
});

function Collections() {
  const { data: items } = useSuspenseQuery(listQuery);
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <p className="eyebrow text-accent">Spring / Summer</p>
        <h1 className="mt-3 font-serif text-5xl">Collections</h1>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Small-run pieces from independent ateliers around the world.
        </p>

        {items.length === 0 ? (
          <div className="mt-16 rounded-2xl border border-border bg-card p-10 text-center">
            <p className="font-serif text-2xl">The first collection is being stitched.</p>
            <p className="mt-2 text-sm text-muted-foreground">Ateliers are uploading their pieces. Check back soon — or apply to sell.</p>
            <Link to="/auth" className="mt-6 inline-flex rounded-full bg-primary px-5 py-2.5 text-sm text-primary-foreground hover:bg-primary/90">
              Become a seller
            </Link>
          </div>
        ) : (
          <div className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((p, i) => (
              <Link key={p.id} to="/product/$id" params={{ id: p.id }} className="group block">
                <div className="overflow-hidden rounded-xl bg-muted">
                  <img
                    src={p.images?.[0] ?? FALLBACKS[i % FALLBACKS.length]}
                    alt={p.title}
                    loading="lazy"
                    className="aspect-[4/5] w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                </div>
                <div className="mt-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-serif text-lg leading-tight truncate">{p.title}</div>
                    {p.store_name && <div className="mt-0.5 text-xs text-muted-foreground truncate">{p.store_name}</div>}
                  </div>
                  <div className="text-sm shrink-0">${Number(p.price).toLocaleString()}</div>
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
