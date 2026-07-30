import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// ---------- Stylist profile ----------
const StylistPrefs = z.object({
  gender: z.string().max(40).optional().default(""),
  age: z.string().max(20).optional().default(""),
  body_type: z.string().max(40).optional().default(""),
  colors: z.array(z.string().max(30)).max(10).optional().default([]),
  budget: z.string().max(40).optional().default(""),
  style: z.string().max(40).optional().default(""),
  occasion: z.string().max(40).optional().default(""),
});
export type StylistPrefsT = z.infer<typeof StylistPrefs>;

export const saveStylistProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => StylistPrefs.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("stylist_profiles")
      .upsert({ user_id: context.userId, prefs: data, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getStylistProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("stylist_profiles")
      .select("prefs,last_picks,updated_at")
      .eq("user_id", context.userId)
      .maybeSingle();
    return data ?? null;
  });

export const generateStylistPicks = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => StylistPrefs.parse(d))
  .handler(async ({ data }) => {

    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: products } = await supabaseAdmin
      .from("products")
      .select("id,title,price,images,tags,occasions,description")
      .eq("status", "published")
      .limit(60);
    const catalog = (products ?? []).map((p) => ({
      id: p.id,
      title: p.title,
      price: p.price,
      tags: p.tags ?? [],
      occasions: p.occasions ?? [],
    }));

    let picks: string[] = [];
    let rationale = "";
    if (catalog.length) {
      const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            {
              role: "system",
              content:
                "You are Loome's personal stylist. Given a shopper's preferences and a JSON catalog, pick up to 6 items that best fit. Return STRICT JSON: {\"picks\": string[], \"rationale\": string}. Picks are product ids from the catalog. Rationale is one short editorial sentence.",
            },
            {
              role: "user",
              content: `Preferences: ${JSON.stringify(data)}\n\nCatalog: ${JSON.stringify(catalog)}`,
            },
          ],
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const raw: string = json.choices?.[0]?.message?.content ?? "";
        const match = raw.match(/\{[\s\S]*\}/);
        if (match) {
          try {
            const parsed = JSON.parse(match[0]);
            if (Array.isArray(parsed.picks)) picks = parsed.picks.filter((s: unknown) => typeof s === "string").slice(0, 6);
            if (typeof parsed.rationale === "string") rationale = parsed.rationale;
          } catch { /* fall through */ }
        }
      }
    }

    // Fallback: first 6 products
    if (!picks.length) picks = catalog.slice(0, 6).map((p) => p.id);

    // Persistence requires an authenticated user; skip here so the quiz works for guests.
    // Signed-in users can save preferences separately via saveStylistProfile.


    // Hydrate for return
    const { data: rows } = await supabaseAdmin
      .from("products")
      .select("id,title,price,images,seller_id")
      .in("id", picks);
    const order = new Map(picks.map((id, i) => [id, i]));
    const items = (rows ?? []).sort((a, b) => (order.get(a.id)! - order.get(b.id)!));
    return { picks: items, rationale };
  });

// ---------- Follows ----------
const FollowInput = z.object({ seller_id: z.string().uuid() });

export const toggleFollow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => FollowInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: existing } = await context.supabase
      .from("follows")
      .select("user_id")
      .eq("user_id", context.userId)
      .eq("seller_id", data.seller_id)
      .maybeSingle();
    if (existing) {
      const { error } = await context.supabase
        .from("follows")
        .delete()
        .eq("user_id", context.userId)
        .eq("seller_id", data.seller_id);
      if (error) throw new Error(error.message);
      return { following: false };
    }
    const { error } = await context.supabase
      .from("follows")
      .insert({ user_id: context.userId, seller_id: data.seller_id });
    if (error) throw new Error(error.message);
    return { following: true };
  });

export const isFollowing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => FollowInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("follows")
      .select("user_id")
      .eq("user_id", context.userId)
      .eq("seller_id", data.seller_id)
      .maybeSingle();
    return { following: !!row };
  });

// ---------- Notifications ----------
export const listNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("notifications")
      .select("id,kind,title,body,link,read,created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(30);
    return data ?? [];
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase
      .from("notifications")
      .update({ read: true })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    return { ok: true };
  });

// ---------- Occasions (public) ----------
export const listProductsByOccasion = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(1).max(40) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("products")
      .select("id,title,price,images,seller_id,occasions")
      .eq("status", "published")
      .contains("occasions", [data.slug])
      .order("created_at", { ascending: false })
      .limit(48);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });
