import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const badgeEnum = z.enum([
  "verified_seller","top_rated","premium_boutique","handmade_expert",
  "fast_delivery","trending_designer","premium_partner","best_seller",
]);
const sellerStatusEnum = z.enum(["pending","under_review","approved","rejected","suspended"]);

async function assertAdmin(supabase: any, userId: string) {
  const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden: admin only");
}

async function logAction(supabase: any, adminId: string, action: string, target_type?: string, target_id?: string, details?: any) {
  await supabase.from("admin_audit_log").insert({ admin_id: adminId, action, target_type, target_id, details });
}

// ---------- Dashboard KPIs ----------
export const getAdminStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [sellers, sellersPending, products, productsActive, orders, customers, revenue, todaySales, verified] = await Promise.all([
      supabaseAdmin.from("sellers").select("user_id", { count: "exact", head: true }),
      supabaseAdmin.from("sellers").select("user_id", { count: "exact", head: true }).in("status", ["pending","under_review"]),
      supabaseAdmin.from("products").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("products").select("id", { count: "exact", head: true }).eq("status","published"),
      supabaseAdmin.from("orders").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("orders").select("total"),
      supabaseAdmin.from("orders").select("total").gte("created_at", new Date(new Date().setHours(0,0,0,0)).toISOString()),
      supabaseAdmin.from("sellers").select("user_id", { count: "exact", head: true }).eq("status","approved"),
    ]);
    const sum = (rows: { total: number }[] | null) => (rows ?? []).reduce((a, r) => a + Number(r.total ?? 0), 0);
    return {
      sellers: sellers.count ?? 0,
      sellersPending: sellersPending.count ?? 0,
      verified: verified.count ?? 0,
      products: products.count ?? 0,
      productsActive: productsActive.count ?? 0,
      orders: orders.count ?? 0,
      customers: customers.count ?? 0,
      revenue: sum(revenue.data as any),
      todaySales: sum(todaySales.data as any),
    };
  });

// ---------- Sellers ----------
export const adminListSellers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("sellers")
      .select("user_id,store_name,full_name,email,phone,location,status,rejection_reason,submitted_at,created_at,verified,rating")
      .order("submitted_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const ids = (data ?? []).map((s: any) => s.user_id);
    const [{ data: badges }, { data: scores }] = await Promise.all([
      supabaseAdmin.from("seller_badges").select("seller_id,badge").in("seller_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]),
      supabaseAdmin.from("seller_trust_scores").select("seller_id,trust_score").in("seller_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]),
    ]);
    const badgeMap = new Map<string, string[]>();
    (badges ?? []).forEach((b: any) => { badgeMap.set(b.seller_id, [...(badgeMap.get(b.seller_id) ?? []), b.badge]); });
    const scoreMap = new Map<string, number>();
    (scores ?? []).forEach((s: any) => scoreMap.set(s.seller_id, s.trust_score));
    return (data ?? []).map((s: any) => ({ ...s, badges: badgeMap.get(s.user_id) ?? [], trust_score: scoreMap.get(s.user_id) ?? 0 }));
  });

export const adminSetSellerStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ seller_id: z.string().uuid(), status: sellerStatusEnum, reason: z.string().optional() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch: any = { status: data.status, reviewed_at: new Date().toISOString(), reviewed_by: context.userId };
    if (data.status === "rejected") patch.rejection_reason = data.reason ?? null;
    if (data.status === "approved") patch.verified = true;
    if (data.status === "suspended") patch.verified = false;
    const { error } = await supabaseAdmin.from("sellers").update(patch).eq("user_id", data.seller_id);
    if (error) throw new Error(error.message);
    await logAction(supabaseAdmin, context.userId, `seller_${data.status}`, "seller", data.seller_id, { reason: data.reason });
    return { ok: true };
  });

export const adminAssignBadge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ seller_id: z.string().uuid(), badge: badgeEnum, note: z.string().optional() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("seller_badges").upsert({
      seller_id: data.seller_id, badge: data.badge, note: data.note ?? null, awarded_by: context.userId,
    }, { onConflict: "seller_id,badge" });
    if (error) throw new Error(error.message);
    await logAction(supabaseAdmin, context.userId, "badge_assigned", "seller", data.seller_id, { badge: data.badge });
    return { ok: true };
  });

export const adminRemoveBadge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ seller_id: z.string().uuid(), badge: badgeEnum }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("seller_badges").delete().eq("seller_id", data.seller_id).eq("badge", data.badge);
    if (error) throw new Error(error.message);
    await logAction(supabaseAdmin, context.userId, "badge_removed", "seller", data.seller_id, { badge: data.badge });
    return { ok: true };
  });

// ---------- Products ----------
export const adminListProducts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("products")
      .select("id,title,price,status,is_featured,seller_id,images,created_at")
      .order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const adminToggleFeatured = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), is_featured: z.boolean() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("products").update({ is_featured: data.is_featured }).eq("id", data.id);
    if (error) throw new Error(error.message);
    await logAction(supabaseAdmin, context.userId, "product_featured_toggle", "product", data.id, { is_featured: data.is_featured });
    return { ok: true };
  });

export const adminArchiveProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("products").update({ status: "archived" }).eq("id", data.id);
    if (error) throw new Error(error.message);
    await logAction(supabaseAdmin, context.userId, "product_archived", "product", data.id);
    return { ok: true };
  });

// ---------- Customers ----------
export const adminListCustomers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: profiles, error }, { data: blocks }, { data: roles }] = await Promise.all([
      supabaseAdmin.from("profiles").select("id,full_name,avatar_url,created_at").order("created_at", { ascending: false }).limit(200),
      supabaseAdmin.from("customer_blocks").select("user_id,reason"),
      supabaseAdmin.from("user_roles").select("user_id,role"),
    ]);
    if (error) throw new Error(error.message);
    const blockMap = new Map((blocks ?? []).map((b: any) => [b.user_id, b.reason]));
    const roleMap = new Map<string, string[]>();
    (roles ?? []).forEach((r: any) => roleMap.set(r.user_id, [...(roleMap.get(r.user_id) ?? []), r.role]));
    return (profiles ?? []).map((p: any) => ({
      ...p, blocked: blockMap.has(p.id), block_reason: blockMap.get(p.id) ?? null, roles: roleMap.get(p.id) ?? [],
    }));
  });

export const adminBlockCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ user_id: z.string().uuid(), reason: z.string().max(500).optional() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("customer_blocks").upsert({
      user_id: data.user_id, reason: data.reason ?? null, blocked_by: context.userId,
    });
    if (error) throw new Error(error.message);
    await logAction(supabaseAdmin, context.userId, "customer_blocked", "user", data.user_id, { reason: data.reason });
    return { ok: true };
  });

export const adminUnblockCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ user_id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("customer_blocks").delete().eq("user_id", data.user_id);
    if (error) throw new Error(error.message);
    await logAction(supabaseAdmin, context.userId, "customer_unblocked", "user", data.user_id);
    return { ok: true };
  });

// ---------- Audit log ----------
export const adminListAudit = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("admin_audit_log")
      .select("id,admin_id,action,target_type,target_id,details,created_at")
      .order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

// ---------- Bootstrap first admin ----------
export const bootstrapFirstAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ email: z.string().email() }).parse(d))
  .handler(async ({ context, data }) => {
    // Any signed-in user can call this; the SQL fn refuses if any admin exists.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: result, error } = await supabaseAdmin.rpc("bootstrap_first_admin", { target_email: data.email });
    if (error) throw new Error(error.message);
    return { message: result as string, callerId: context.userId };
  });
