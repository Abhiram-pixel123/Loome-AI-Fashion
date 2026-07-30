import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { queryOptions, useMutation, useQuery, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { BadgeCheck, Heart, MapPin, Star } from "lucide-react";
import { toast } from "sonner";
import { getPublicSellerById, getPublicSellerProducts } from "@/lib/public-directory.functions";
import { isFollowing, toggleFollow } from "@/lib/features.functions";
import { supabase } from "@/integrations/supabase/client";
import { DesignerPortfolio } from "@/components/designer-portfolio";
import catSuits from "@/assets/cat-suits.jpg";
import catOccasion from "@/assets/cat-occasion.jpg";
import catLeather from "@/assets/cat-leather.jpg";
import catCasual from "@/assets/cat-casual.jpg";

const FALLBACKS = [catSuits, catOccasion, catLeather, catCasual];
const SITE = "https://loom-fashion-ai.lovable.app";

function studioQuery(id: string) {
  return queryOptions({
    queryKey: ["studio", id],
    queryFn: async () => {
      const [seller, products] = await Promise.all([
        getPublicSellerById({ data: { id } }),
        getPublicSellerProducts({ data: { id } }),
      ]);
      if (!seller) throw notFound();
      return { seller, products };
    },
    staleTime: 60_000,
  });
}

export const Route = createFileRoute("/designers/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(studioQuery(params.id)),
  component: StudioDetail,
  head: ({ loaderData }) => {
    const name = loaderData?.seller.store_name ?? "Studio";
    const title = `${name} — Studio on Loome`;
    const desc = loaderData?.seller.bio ?? `Explore pieces by ${name} on Loome.`;
    return {
      meta: [
        { title },
        { name: "description", content: desc.slice(0, 155) },
        { property: "og:title", content: title },
        { property: "og:description", content: desc.slice(0, 155) },
        { property: "og:type", content: "profile" },
      ],
      links: loaderData ? [{ rel: "canonical", href: `${SITE}/designers/${loaderData.seller.user_id}` }] : [],
    };
  },
  errorComponent: ({ error }) => <div className="p-10 text-sm">{error.message}</div>,
  notFoundComponent: () => (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-6 py-24 text-center">
        <p className="eyebrow text-accent">404</p>
        <h1 className="mt-3 font-serif text-4xl">Studio not found</h1>
        <p className="mt-3 text-muted-foreground">This atelier isn't on Loome — or hasn't opened yet.</p>
        <Link to="/designers" className="mt-6 inline-flex rounded-full bg-primary px-5 py-2.5 text-sm text-primary-foreground hover:bg-primary/90">
          Back to designers
        </Link>
      </main>
      <SiteFooter />
    </div>
  ),
});

function StudioDetail() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(studioQuery(id));
  const { seller, products } = data;

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <Link to="/designers" className="text-xs text-muted-foreground hover:text-accent">
          ← All designers
        </Link>

        <section className="mt-6 rounded-3xl border border-border bg-card p-8 sm:p-10">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="min-w-0">
              <p className="eyebrow text-accent">Independent atelier</p>
              <h1 className="mt-2 font-serif text-4xl sm:text-5xl">{seller.store_name}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                {seller.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {seller.location}
                  </span>
                )}
                {seller.verified && (
                  <span className="inline-flex items-center gap-1 text-accent">
                    <BadgeCheck className="h-3.5 w-3.5" /> Verified maker
                  </span>
                )}
                {seller.rating ? (
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 fill-current" /> {Number(seller.rating).toFixed(1)}
                  </span>
                ) : null}
              </div>
            </div>
            <FollowButton sellerId={seller.user_id} />
          </div>
          {(seller.bio || seller.specialty) && (
            <p className="mt-6 max-w-2xl text-sm leading-relaxed text-foreground/80">
              {seller.bio ?? seller.specialty}
            </p>
          )}
        </section>

        <DesignerPortfolio id={id} />

        <section className="mt-12">
          <h2 className="font-serif text-2xl">The collection</h2>
          {products.length === 0 ? (
            <p className="mt-6 text-sm text-muted-foreground">
              This atelier hasn't published pieces yet. Check back soon.
            </p>
          ) : (
            <div className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {products.map((p, i) => (
                <Link key={p.id} to="/product/$id" params={{ id: p.id }} preload="intent" className="group block">
                  <div className="overflow-hidden rounded-xl bg-muted">
                    <img
                      src={p.images?.[0] ?? FALLBACKS[i % FALLBACKS.length]}
                      alt={p.title}
                      loading="lazy"
                      className="aspect-[4/5] w-full object-cover transition duration-700 group-hover:scale-105"
                    />
                  </div>
                  <div className="mt-4 flex items-start justify-between gap-3">
                    <div className="font-serif text-lg leading-tight truncate">{p.title}</div>
                    <div className="text-sm shrink-0">${Number(p.price).toLocaleString()}</div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function FollowButton({ sellerId }: { sellerId: string }) {
  const qc = useQueryClient();
  const [authed, setAuthed] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setAuthed(!!data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setAuthed(!!s?.user));
    return () => sub.subscription.unsubscribe();
  }, []);

  const isFollowingFn = useServerFn(isFollowing);
  const toggleFn = useServerFn(toggleFollow);
  const { data } = useQuery({
    queryKey: ["following", sellerId, authed],
    queryFn: () => isFollowingFn({ data: { seller_id: sellerId } }),
    enabled: authed === true,
  });
  const mut = useMutation({
    mutationFn: () => toggleFn({ data: { seller_id: sellerId } }),
    onSuccess: (res) => {
      qc.setQueryData(["following", sellerId, authed], res);
      toast.success(res.following ? "Following this atelier" : "Unfollowed");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (authed === false) {
    return (
      <Link to="/auth" className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm hover:bg-secondary">
        <Heart className="h-4 w-4" /> Sign in to follow
      </Link>
    );
  }
  const following = !!data?.following;
  return (
    <button
      onClick={() => mut.mutate()}
      disabled={mut.isPending || authed === null}
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm transition ${
        following
          ? "border border-accent bg-accent/10 text-accent"
          : "bg-primary text-primary-foreground hover:bg-primary/90"
      }`}
    >
      <Heart className={`h-4 w-4 ${following ? "fill-current" : ""}`} />
      {following ? "Following" : "Follow"}
    </button>
  );
}
