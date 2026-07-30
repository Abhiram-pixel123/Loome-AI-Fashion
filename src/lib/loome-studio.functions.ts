import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const configSchema = z.object({
  garment: z.string().max(40),
  fabric: z.string().max(40),
  colors: z.array(z.string().max(30)).max(6),
  sleeve: z.string().max(40),
  neckline: z.string().max(40),
  fit: z.string().max(40),
  embellishment: z.string().max(40),
  inspiration_urls: z.array(z.string().max(500)).max(6),
  measurements: z.record(z.string().max(40), z.string().max(20)),
  notes: z.string().max(1000),
  budget: z.string().max(40),
  occasion: z.string().max(40),
});

const draftSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(1).max(120),
  config: configSchema,
  estimated_price: z.number().nonnegative().optional(),
  estimated_days: z.number().int().nonnegative().optional(),
  sustainability_score: z.number().int().min(0).max(10).optional(),
  matched_seller_id: z.string().uuid().nullable().optional(),
  ai_notes: z.string().max(2000).optional(),
  status: z.enum(["draft", "submitted"]).optional(),
});

/** AI style notes + Tailor Match. Public so guests can explore the studio. */
export const adviseDesign = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => configSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: sellers } = await supabaseAdmin
      .from("sellers")
      .select("user_id,store_name,specialty,specializations,location,rating,years_experience,seller_level")
      .eq("status", "approved")
      .limit(40);

    const candidates = (sellers ?? []).map((s) => ({
      id: s.user_id,
      store: s.store_name,
      specialty: s.specialty,
      specializations: s.specializations ?? [],
      rating: s.rating,
      years: s.years_experience,
    }));

    let notes = "";
    let matchId: string | null = null;

    const key = process.env.LOVABLE_API_KEY;
    if (key) {
      try {
        const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash",
            messages: [
              {
                role: "system",
                content:
                  'You are Loome Studio\'s master tailor. Given a custom garment configuration and a list of approved ateliers, return STRICT JSON: {"notes": string, "match_id": string|null}. "notes" is 2-3 short editorial sentences of styling and construction advice. "match_id" is the id of the best-suited atelier from the list, or null if the list is empty.',
              },
              {
                role: "user",
                content: `Design: ${JSON.stringify(data)}\n\nAteliers: ${JSON.stringify(candidates)}`,
              },
            ],
          }),
        });
        if (res.ok) {
          const json = await res.json();
          const raw: string = json.choices?.[0]?.message?.content ?? "";
          const m = raw.match(/\{[\s\S]*\}/);
          if (m) {
            const parsed = JSON.parse(m[0]);
            if (typeof parsed.notes === "string") notes = parsed.notes;
            if (typeof parsed.match_id === "string") matchId = parsed.match_id;
          }
        }
      } catch {
        /* degrade gracefully */
      }
    }

    if (!matchId && candidates.length) {
      const sorted = [...candidates].sort((a, b) => Number(b.rating ?? 0) - Number(a.rating ?? 0));
      matchId = sorted[0].id;
    }
    if (!notes) {
      notes =
        "A considered silhouette. Keep the palette tight, let the fabric do the talking, and ask your maker for a single fitting before final stitching.";
    }
    const match = candidates.find((c) => c.id === matchId) ?? null;
    return { notes, match };
  });

/**
 * Read-only lookup of a shared design by its unguessable share token.
 * Runs server-side with an explicit safe-column projection so the drafts
 * table itself stays owner-only under RLS (no public SELECT policy).
 */
export const getSharedDraft = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ token: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("design_drafts")
      .select("title,config,estimated_price,estimated_days,sustainability_score,ai_notes")
      .eq("share_token", data.token)
      .maybeSingle();
    return row ?? null;
  });

export const listMyDrafts = createServerFn({ method: "GET" })

  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("design_drafts")
      .select("id,title,config,estimated_price,estimated_days,sustainability_score,status,share_token,updated_at")
      .eq("user_id", context.userId)
      .order("updated_at", { ascending: false })
      .limit(30);
    return data ?? [];
  });

export const saveDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => draftSchema.parse(d))
  .handler(async ({ data, context }) => {
    const row = {
      user_id: context.userId,
      title: data.title,
      config: data.config,
      estimated_price: data.estimated_price ?? null,
      estimated_days: data.estimated_days ?? null,
      sustainability_score: data.sustainability_score ?? null,
      matched_seller_id: data.matched_seller_id ?? null,
      ai_notes: data.ai_notes ?? null,
      status: data.status ?? "draft",
    };
    if (data.id) {
      const { data: up, error } = await context.supabase
        .from("design_drafts")
        .update(row)
        .eq("id", data.id)
        .eq("user_id", context.userId)
        .select("id,share_token")
        .maybeSingle();
      if (error) throw new Error(error.message);
      return up;
    }
    const { data: ins, error } = await context.supabase
      .from("design_drafts")
      .insert(row)
      .select("id,share_token")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return ins;
  });

export const deleteDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase.from("design_drafts").delete().eq("id", data.id).eq("user_id", context.userId);
    return { ok: true };
  });
