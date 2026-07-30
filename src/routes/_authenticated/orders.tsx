import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { ProductionTimeline, StageChip } from "@/components/production-timeline";
import { getOrderTimeline, listMyOrders } from "@/lib/production.functions";
import { predictDeliveryDays, stageLabel } from "@/lib/production-stages";
import { supabase } from "@/integrations/supabase/client";
import { Truck } from "lucide-react";

export const Route = createFileRoute("/_authenticated/orders")({
  component: OrdersPage,
  head: () => ({
    meta: [
      { title: "Your orders & production tracking — Loome" },
      { name: "description", content: "Follow every stage of your made-to-measure order, from fabric to delivery." },
      { property: "og:title", content: "Your orders & production tracking — Loome" },
      { property: "og:description", content: "Follow every stage of your made-to-measure order, from fabric to delivery." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function OrdersPage() {
  const listFn = useServerFn(listMyOrders);
  const qc = useQueryClient();
  const { data: orders = [], isLoading } = useQuery({ queryKey: ["my-orders"], queryFn: () => listFn({}) });
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const channel = supabase
      .channel("production-events-customer")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "production_events" }, () => {
        qc.invalidateQueries({ queryKey: ["my-orders"] });
        qc.invalidateQueries({ queryKey: ["order-timeline"] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc]);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <p className="eyebrow text-accent">Production tracking</p>
        <h1 className="mt-2 font-serif text-4xl">Your orders</h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          Every made-to-measure piece moves through twelve stages. Updates appear here the moment your maker logs them.
        </p>

        {isLoading && <p className="mt-10 text-sm text-muted-foreground">Loading…</p>}
        {!isLoading && orders.length === 0 && (
          <div className="mt-10 rounded-2xl border border-border bg-card p-8 text-center">
            <p className="text-sm text-muted-foreground">No orders yet.</p>
            <Link to="/collections" className="mt-4 inline-flex rounded-full bg-primary px-5 py-2.5 text-sm text-primary-foreground hover:bg-primary/90">
              Browse collections
            </Link>
          </div>
        )}

        <div className="mt-8 space-y-4">
          {orders.map((o) => (
            <div key={o.id} className="rounded-2xl border border-border bg-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-serif text-lg">Order #{o.id.slice(0, 8)}</div>
                  <div className="text-xs text-muted-foreground">
                    Placed {new Date(o.created_at).toLocaleDateString()} · ${Number(o.total).toLocaleString()}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <StageChip stage={o.production_stage} />
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Truck className="h-3.5 w-3.5" />
                    {o.production_stage === "delivered"
                      ? "Delivered"
                      : `~${predictDeliveryDays(o.production_stage)} days to delivery`}
                  </span>
                  <button
                    onClick={() => setOpen(open === o.id ? null : o.id)}
                    className="rounded-full border border-border px-4 py-1.5 text-xs hover:border-accent hover:text-accent"
                  >
                    {open === o.id ? "Hide timeline" : "View timeline"}
                  </button>
                </div>
              </div>
              {open === o.id && <OrderTimeline orderId={o.id} fallbackStage={o.production_stage} />}
            </div>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function OrderTimeline({ orderId, fallbackStage }: { orderId: string; fallbackStage: string }) {
  const fn = useServerFn(getOrderTimeline);
  const { data } = useQuery({
    queryKey: ["order-timeline", orderId],
    queryFn: () => fn({ data: { order_id: orderId } }),
  });
  return (
    <div className="mt-6 border-t border-border/60 pt-6">
      <div className="mb-4 text-xs uppercase tracking-widest text-muted-foreground">
        Current stage — {stageLabel(data?.order.production_stage ?? fallbackStage)}
      </div>
      <ProductionTimeline currentStage={data?.order.production_stage ?? fallbackStage} events={data?.events ?? []} />
    </div>
  );
}
