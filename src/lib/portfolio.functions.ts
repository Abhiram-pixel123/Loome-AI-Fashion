import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const idSchema = z.object({ id: z.string().uuid() });

const portfolioSchema = z.object({
  story: z.string().max(2000).optional().default(""),
  years_experience: z.number().int().min(0).max(80).optional(),
  specializations: z.array(z.string().max(60)).max(12).optional().default([]),
  certifications: z.array(z.string().max(120)).max(12).optional().default([]),
  gallery_urls: z.array(z.string().url()).max(24).optional().default([]),
  intro_video_url: z.string().url().or(z.literal("")).optional().default(""),
  social_links: z
    .object({
      instagram: z.string().max(200).optional(),
      website: z.string().max(200).optional(),
      tiktok: z.string().max(200).optional(),
    })
    .optional(),
});

export type PublicPortfolio = {
  user_id: string;
  store_name: string;
  bio: string | null;
  story: string | null;
  location: string | null;
  specialty: string | null;
  verified: boolean;
  rating: number | null;
  years_experience: number | null;
  specializations: string[];
  certifications: string[];
  gallery_urls: string[];
  intro_video_url: string | null;
  response_time_mins: number | null;
  completion_rate: number;
  delivery_success_rate: number;
  seller_level: string;
  social_links: Record<string, string> | null;
  logo_url: string | null;
  banner_url: string | null;
  badges: string[];
  reviews: { id: string; rating: number; comment: string | null; created_at: string }[];
};

const PUBLIC_COLS =
  "user_id,store_name,bio,story,location,specialty,verified,rating,years_experience,specializations,certifications,gallery_urls,intro_video_url,response_time_mins,completion_rate,delivery_success_rate,seller_level,social_links,logo_url,banner_url";

export const getPublicPortfolio = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => idSchema.parse(d))
  .handler(async ({ data }): Promise<PublicPortfolio | null> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: seller, error } = await supabaseAdmin
      .from("sellers")
      .select(PUBLIC_COLS)
      .eq("user_id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!seller) return null;

    const [{ data: badges }, { data: products }] = await Promise.all([
      supabaseAdmin.from("seller_badges").select("badge").eq("seller_id", data.id),
      supabaseAdmin.from("products").select("id").eq("seller_id", data.id).eq("status", "published").limit(100),
    ]);
    const productIds = (products ?? []).map((p) => p.id);
    let reviews: PublicPortfolio["reviews"] = [];
    if (productIds.length) {
      const { data: rv } = await supabaseAdmin
        .from("reviews")
        .select("id,rating,comment,created_at")
        .in("product_id", productIds)
        .order("created_at", { ascending: false })
        .limit(12);
      reviews = (rv ?? []) as PublicPortfolio["reviews"];
    }

    return {
      ...(seller as unknown as Omit<PublicPortfolio, "badges" | "reviews">),
      badges: (badges ?? []).map((b: { badge: string }) => b.badge),
      reviews,
    };
  });

export const getMyPortfolio = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("sellers")
      .select(PUBLIC_COLS)
      .eq("user_id", context.userId)
      .maybeSingle();
    return data ?? null;
  });

export const saveMyPortfolio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => portfolioSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("sellers")
      .update({
        story: data.story || null,
        years_experience: data.years_experience ?? null,
        specializations: data.specializations,
        certifications: data.certifications,
        gallery_urls: data.gallery_urls,
        intro_video_url: data.intro_video_url || null,
        ...(data.social_links ? { social_links: data.social_links } : {}),
      })
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
