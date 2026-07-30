import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type RepairEntry = { date: string; type: string; note: string; by: string | null };

export type Passport = {
  product_id: string;
  fabric_origin: string | null;
  fabric_composition: string | null;
  mill: string | null;
  made_in: string | null;
  technique: string | null;
  production_days: number | null;
  care_instructions: string | null;
  sustainability_notes: string | null;
  eco_score: number | null;
  authenticity_code: string;
  repair_history: RepairEntry[];
  updated_at: string;
};

const COLUMNS =
  "product_id,fabric_origin,fabric_composition,mill,made_in,technique,production_days,care_instructions,sustainability_notes,eco_score,authenticity_code,repair_history,updated_at";

const idSchema = z.object({ product_id: z.string().uuid() });

export const getProductPassport = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => idSchema.parse(d))
  .handler(async ({ data }): Promise<Passport | null> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("product_passports")
      .select(COLUMNS)
      .eq("product_id", data.product_id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;
    return { ...row, repair_history: (row.repair_history ?? []) as RepairEntry[] } as Passport;
  });

const upsertSchema = z.object({
  product_id: z.string().uuid(),
  fabric_origin: z.string().max(160).nullable().default(null),
  fabric_composition: z.string().max(240).nullable().default(null),
  mill: z.string().max(160).nullable().default(null),
  made_in: z.string().max(160).nullable().default(null),
  technique: z.string().max(240).nullable().default(null),
  production_days: z.number().int().min(0).max(400).nullable().default(null),
  care_instructions: z.string().max(1200).nullable().default(null),
  sustainability_notes: z.string().max(1200).nullable().default(null),
  eco_score: z.number().int().min(0).max(100).nullable().default(null),
});

export const upsertProductPassport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => upsertSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: owned, error: ownErr } = await context.supabase
      .from("products")
      .select("id")
      .eq("id", data.product_id)
      .eq("seller_id", context.userId)
      .maybeSingle();
    if (ownErr) throw new Error(ownErr.message);
    if (!owned) throw new Error("You can only edit passports for your own pieces.");

    const { error } = await context.supabase
      .from("product_passports")
      .upsert({ ...data }, { onConflict: "product_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const repairSchema = z.object({
  product_id: z.string().uuid(),
  type: z.string().min(1).max(80),
  note: z.string().max(600).default(""),
});

export const addRepairEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => repairSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: owned } = await context.supabase
      .from("products")
      .select("id")
      .eq("id", data.product_id)
      .eq("seller_id", context.userId)
      .maybeSingle();
    if (!owned) throw new Error("You can only log repairs on your own pieces.");

    const { data: existing } = await context.supabase
      .from("product_passports")
      .select("repair_history")
      .eq("product_id", data.product_id)
      .maybeSingle();

    const history = ((existing?.repair_history ?? []) as RepairEntry[]).slice(0, 49);
    const entry: RepairEntry = {
      date: new Date().toISOString(),
      type: data.type,
      note: data.note,
      by: null,
    };

    const { error } = await context.supabase
      .from("product_passports")
      .upsert({ product_id: data.product_id, repair_history: [entry, ...history] }, { onConflict: "product_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
