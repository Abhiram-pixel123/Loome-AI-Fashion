import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PRODUCTION_STAGE_KEYS } from "@/lib/production-stages";

const orderIdSchema = z.object({ order_id: z.string().uuid() });
const eventSchema = z.object({
  order_id: z.string().uuid(),
  stage: z.enum(PRODUCTION_STAGE_KEYS as [string, ...string[]]),
  note: z.string().max(500).optional().default(""),
});

export const listMyOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("orders")
      .select("id,total,status,production_stage,created_at,updated_at")
      .eq("customer_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const listSellerOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: items } = await context.supabase
      .from("order_items")
      .select("order_id,title,qty,price")
      .eq("seller_id", context.userId)
      .limit(200);
    const ids = Array.from(new Set((items ?? []).map((i) => i.order_id)));
    if (!ids.length) return [];
    const { data: orders, error } = await context.supabase
      .from("orders")
      .select("id,total,status,production_stage,created_at")
      .in("id", ids)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (orders ?? []).map((o) => ({
      ...o,
      items: (items ?? []).filter((i) => i.order_id === o.id),
    }));
  });

export const getOrderTimeline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => orderIdSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: order } = await context.supabase
      .from("orders")
      .select("id,total,status,production_stage,created_at,customer_id")
      .eq("id", data.order_id)
      .maybeSingle();
    if (!order) throw new Error("Order not found");
    const { data: events } = await context.supabase
      .from("production_events")
      .select("id,stage,note,created_at")
      .eq("order_id", data.order_id)
      .order("created_at", { ascending: true });
    return { order, events: events ?? [] };
  });

export const addProductionEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => eventSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("production_events").insert({
      order_id: data.order_id,
      stage: data.stage as never,
      note: data.note || null,
      created_by: context.userId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
