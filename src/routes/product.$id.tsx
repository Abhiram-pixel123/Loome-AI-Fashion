import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { FashionPassport } from "@/components/fashion-passport";

import { supabase } from "@/integrations/supabase/client";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sparkles, Star, ShoppingBag, Heart, MapPin, BadgeCheck } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { generateStylistNotes } from "@/lib/ai.functions";
import { getPublicSellerById, getPublicProfileNames } from "@/lib/public-directory.functions";
import { toast } from "sonner";
import catSuits from "@/assets/cat-suits.jpg";
import catOccasion from "@/assets/cat-occasion.jpg";
import catLeather from "@/assets/cat-leather.jpg";
import catCasual from "@/assets/cat-casual.jpg";

const FALLBACKS = [catSuits, catOccasion, catLeather, catCasual];

type ProductRow = {
  id: string;
  title: string;
  description: string | null;
  price: number;
  images: string[];
  stock: number;
  status: string;
  seller_id: string;
};
type SellerRow = {
  user_id: string;
  store_name: string;
  bio: string | null;
  location: string | null;
  specialty: string | null;
  verified: boolean;
  rating: number | null;
};
type ReviewRow = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  customer_id: string;
};
type Detail = { product: ProductRow; seller: SellerRow | null; reviews: ReviewRow[]; reviewerNames: Record<string, string> };

function productQuery(id: string) {
  return queryOptions({
    queryKey: ["product", id],
    queryFn: async (): Promise<Detail> => {
      const { data: product, error } = await supabase
        .from("products")
        .select("id,title,description,price,images,stock,status,seller_id")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!product) throw notFound();

      const [seller, { data: reviews }] = await Promise.all([
        getPublicSellerById({ data: { id: product.seller_id } }),
        supabase.from("reviews").select("id,rating,comment,created_at,customer_id").eq("product_id", id).order("created_at", { ascending: false }).limit(20),
      ]);

      const ids = Array.from(new Set((reviews ?? []).map((r) => r.customer_id)));
      let reviewerNames: Record<string, string> = {};
      if (ids.length) {
        const profs = await getPublicProfileNames({ data: { ids } });
        reviewerNames = Object.fromEntries(profs.map((p) => [p.id, p.full_name ?? "A Loome customer"]));
      }

      return {
        product: product as ProductRow,
        seller: (seller ?? null) as SellerRow | null,
        reviews: (reviews ?? []) as ReviewRow[],
        reviewerNames,
      };
    },
  });
}

const SITE = "https://loom-fashion-ai.lovable.app";

export const Route = createFileRoute("/product/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(productQuery(params.id)),
  component: ProductPage,
  head: ({ params, loaderData }) => {
    const d = loaderData as Detail | undefined;
    const p = d?.product;
    const url = `${SITE}/product/${params.id}`;
    const title = p ? `${p.title} — Loome` : "Product — Loome";
    const rawDesc = p?.description?.trim() ?? "";
    const description = rawDesc
      ? rawDesc.slice(0, 155)
      : `Shop ${p?.title ?? "handmade pieces"} on Loome — small-batch fashion made by independent ateliers.`;
    const image = p?.images?.[0];
    const absImage = image ? (image.startsWith("http") ? image : `${SITE}${image}`) : undefined;
    return {
      meta: [
        { title: title.slice(0, 60) },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:type", content: "product" },
        ...(absImage ? [
          { property: "og:image", content: absImage },
          { name: "twitter:image", content: absImage },
        ] : []),
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: p
        ? [{
            type: "application/ld+json",
            children: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Product",
              name: p.title,
              description: rawDesc || undefined,
              image: absImage ? [absImage] : undefined,
              brand: d?.seller?.store_name ? { "@type": "Brand", name: d.seller.store_name } : undefined,
              offers: {
                "@type": "Offer",
                priceCurrency: "USD",
                price: Number(p.price),
                availability: p.stock > 0
                  ? "https://schema.org/InStock"
                  : "https://schema.org/PreOrder",
                url,
              },
            }),
          }]
        : [],
    };
  },
  errorComponent: ({ error }) => (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="font-serif text-3xl">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
        <Link to="/collections" className="mt-6 inline-block text-accent hover:underline">Back to collections →</Link>
      </div>
      <SiteFooter />
    </div>
  ),
  notFoundComponent: () => (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <p className="eyebrow text-accent">404</p>
        <h1 className="mt-3 font-serif text-4xl">This piece isn't here</h1>
        <p className="mt-2 text-muted-foreground">It may have been unlisted or the link is wrong.</p>
        <Link to="/collections" className="mt-6 inline-block text-accent hover:underline">Browse collections →</Link>
      </div>
      <SiteFooter />
    </div>
  ),
});

function ProductPage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(productQuery(id));
  const { product, seller, reviews, reviewerNames } = data;

  const gallery = product.images?.length ? product.images : FALLBACKS;
  const [active, setActive] = useState(0);
  const [notes, setNotes] = useState<string>("");
  const [aiLoading, setAiLoading] = useState(false);
  const genNotes = useServerFn(generateStylistNotes);

  const avgRating = reviews.length
    ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
    : null;

  async function stylistNotes() {
    setAiLoading(true);
    try {
      const out = await genNotes({
        data: {
          title: product.title,
          maker: seller?.store_name ?? "",
          price: Number(product.price),
          description: product.description ?? "",
        },
      });
      setNotes(out.notes);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI failed");
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <main>
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <nav className="text-xs text-muted-foreground">
          <Link to="/collections" className="hover:text-accent">Collections</Link> <span className="mx-1.5">/</span>
          <span className="text-foreground">{product.title}</span>
        </nav>
      </div>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-8 sm:px-6 lg:grid-cols-2 lg:gap-14 lg:px-8">
        {/* Gallery */}
        <div>
          <div className="overflow-hidden rounded-2xl bg-muted">
            <img src={gallery[active]} alt={product.title} className="aspect-[4/5] w-full object-cover" />
          </div>
          {gallery.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2">
              {gallery.map((src, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-label={`View image ${i + 1} of ${gallery.length}`}
                  aria-pressed={i === active}
                  className={`overflow-hidden rounded-lg border transition ${i === active ? "border-accent" : "border-border hover:border-foreground/40"}`}
                >
                  <img src={src} alt="" className="aspect-square w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div>
          <p className="eyebrow text-accent">{seller?.specialty ?? "Independent atelier"}</p>
          <h1 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">{product.title}</h1>

          <div className="mt-4 flex items-center gap-4">
            <div className="text-2xl font-serif">${Number(product.price).toLocaleString()}</div>
            {avgRating !== null && (
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <Star className="h-4 w-4 fill-accent stroke-accent" />
                {avgRating.toFixed(1)} <span className="opacity-70">({reviews.length})</span>
              </div>
            )}
            <span className={`ml-auto text-xs ${product.stock > 0 ? "text-accent" : "text-destructive"}`}>
              {product.stock > 0 ? `In stock · ${product.stock}` : "Made to order"}
            </span>
          </div>

          {product.description && (
            <p className="mt-6 whitespace-pre-line text-sm leading-relaxed text-foreground/85">{product.description}</p>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            <Button className="rounded-full px-6" disabled={product.stock === 0 && product.status !== "published"}>
              <ShoppingBag className="mr-2 h-4 w-4" />
              {product.stock > 0 ? "Add to bag" : "Enquire to order"}
            </Button>
            <Button variant="outline" className="rounded-full" aria-label="Save">
              <Heart className="h-4 w-4" />
            </Button>
          </div>

          {/* AI stylist notes */}
          <div className="mt-10 rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow text-accent">Loome Stylist</p>
                <h2 className="mt-1 font-serif text-xl">Styling notes</h2>
              </div>
              <Button variant="outline" size="sm" onClick={stylistNotes} disabled={aiLoading} className="rounded-full">
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                {aiLoading ? "Writing…" : notes ? "Regenerate" : "Generate"}
              </Button>
            </div>
            {notes ? (
              <div className="mt-4 whitespace-pre-line text-sm leading-relaxed text-foreground/85">{notes}</div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                Get a short set of styling ideas and care notes, written by our AI stylist based on this piece.
              </p>
            )}
          </div>

          {/* Seller */}
          {seller && (
            <div className="mt-6 rounded-2xl border border-border bg-card p-6">
              <div className="flex items-start gap-4">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-accent/15 font-serif text-lg text-accent">
                  {seller.store_name.slice(0, 1)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <div className="font-serif text-lg truncate">{seller.store_name}</div>
                    {seller.verified && <BadgeCheck className="h-4 w-4 text-accent" aria-label="Verified" />}
                  </div>
                  {seller.location && (
                    <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="h-3 w-3" /> {seller.location}
                    </div>
                  )}
                  {seller.bio && <p className="mt-3 text-sm text-muted-foreground">{seller.bio}</p>}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Digital Fashion Passport */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <FashionPassport productId={product.id} designer={seller?.store_name ?? null} />
      </div>

      {/* Reviews */}

      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="border-t border-border pt-12">
          <div className="flex items-end justify-between">
            <div>
              <p className="eyebrow text-muted-foreground">Reviews</p>
              <h2 className="mt-2 font-serif text-3xl">What customers say</h2>
            </div>
            {avgRating !== null && (
              <div className="text-right">
                <div className="font-serif text-3xl">{avgRating.toFixed(1)}</div>
                <div className="text-xs text-muted-foreground">{reviews.length} review{reviews.length === 1 ? "" : "s"}</div>
              </div>
            )}
          </div>

          {reviews.length === 0 ? (
            <p className="mt-8 text-sm text-muted-foreground">No reviews yet. Be the first to share your experience.</p>
          ) : (
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {reviews.map((r) => (
                <article key={r.id} className="rounded-2xl border border-border bg-card p-6">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 ${i < r.rating ? "fill-accent stroke-accent" : "stroke-muted-foreground/40"}`}
                      />
                    ))}
                  </div>
                  {r.comment && <p className="mt-3 text-sm leading-relaxed">{r.comment}</p>}
                  <div className="mt-4 text-xs text-muted-foreground">
                    {reviewerNames[r.customer_id] ?? "A Loome customer"} · {new Date(r.created_at).toLocaleDateString()}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
      </main>

      <SiteFooter />
    </div>
  );
}
