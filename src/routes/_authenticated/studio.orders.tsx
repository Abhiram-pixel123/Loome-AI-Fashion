import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { ProductionTimeline, StageChip } from "@/components/production-timeline";
import { addProductionEvent, getOrderTimeline, listSellerOrders } from "@/lib/production.functions";
import { PRODUCTION_STAGES, stageIndex } from "@/lib/production-stages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/studio/orders")({
  component: SellerOrders,
  head: () => ({ meta: [{ title: "Production board — Loome Seller Studio" }] }),
});

function SellerOrders() {
  const listFn = useServerFn(listSellerOrders);
  const { data: orders = [], isLoading } = useQuery({ queryKey: ["seller-orders"], queryFn: () => listFn({}) });

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <p className="eyebrow text-accent">Seller studio</p>
        <h1 className="mt-2 font-serif text-4xl">Production board</h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          Advance each order through the twelve craft stages. Your customer is notified instantly on every update.
        </p>

        {isLoading && <p className="mt-10 text-sm text-muted-foreground">Loading…</p>}
        {!isLoading && orders.length === 0 && (
          <p className="mt-10 text-sm text-muted-foreground">No orders yet. They'll appear here as customers buy your pieces.</p>
        )}

        <div className="mt-8 space-y-4">
          {orders.map((o) => (
            <OrderCard key={o.id} order={o} />
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

type SellerOrder = {
  id: string;
  total: number;
  production_stage: string;
  created_at: string;
  items: { title: string; qty: number; price: number }[];
};

function OrderCard({ order }: { order: SellerOrder }) {
  const qc = useQueryClient();
  const timelineFn = useServerFn(getOrderTimeline);
  const advanceFn = useServerFn(addProductionEvent);
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);

  const { data } = useQuery({
    queryKey: ["order-timeline", order.id],
    queryFn: () => timelineFn({ data: { order_id: order.id } }),
    enabled: open,
  });

  const current = data?.order.production_stage ?? order.production_stage;
  const nextStage = PRODUCTION_STAGES[stageIndex(current) + 1];

  const advance = useMutation({
    mutationFn: (stage: string) => advanceFn({ data: { order_id: order.id, stage, note } }),
    onSuccess: () => {
      setNote("");
      toast.success("Stage updated — customer notified");
      qc.invalidateQueries({ queryKey: ["seller-orders"] });
      qc.invalidateQueries({ queryKey: ["order-timeline", order.id] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Update failed"),
  });

  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="font-serif text-lg">Order #{order.id.slice(0, 8)}</div>
          <div className="text-xs text-muted-foreground">
            {order.items.map((i) => `${i.title} ×${i.qty}`).join(", ") || "—"}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StageChip stage={current} />
          <button onClick={() => setOpen(!open)} className="rounded-full border border-border px-4 py-1.5 text-xs hover:border-accent hover:text-accent">
            {open ? "Close" : "Manage"}
          </button>
        </div>
      </div>

      {open && (
        <div className="mt-6 grid gap-8 border-t border-border/60 pt-6 md:grid-cols-2">
          <ProductionTimeline currentStage={current} events={data?.events ?? []} compact />
          <div>
            <div className="text-xs uppercase tracking-widest text-muted-foreground">Advance production</div>
            {nextStage ? (
              <>
                <p className="mt-3 text-sm">
                  Next stage: <span className="font-medium">{nextStage.label}</span>
                </p>
                <Input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Note for the customer (optional)"
                  className="mt-3"
                />
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    className="rounded-full"
                    disabled={advance.isPending}
                    onClick={() => advance.mutate(nextStage.key)}
                  >
                    {advance.isPending ? "Updating…" : `Mark ${nextStage.label}`}
                  </Button>
                  <select
                    className="rounded-full border border-input bg-background px-4 py-2 text-sm"
                    value=""
                    onChange={(e) => e.target.value && advance.mutate(e.target.value)}
                  >
                    <option value="">Jump to stage…</option>
                    {PRODUCTION_STAGES.map((s) => (
                      <option key={s.key} value={s.key}>{s.label}</option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">This order is delivered. Nothing left to update.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
