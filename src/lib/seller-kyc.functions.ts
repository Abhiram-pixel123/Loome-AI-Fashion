import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const kycSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  store_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(4).max(40),
  address: z.string().trim().min(4).max(500),
  gov_id_url: z.string().url().or(z.literal("")).optional(),
  business_reg_url: z.string().url().or(z.literal("")).optional(),
  bank_details: z.object({
    account_name: z.string().max(120).optional(),
    account_number: z.string().max(60).optional(),
    bank_name: z.string().max(120).optional(),
    routing: z.string().max(60).optional(),
    iban: z.string().max(60).optional(),
  }).optional(),
  profile_photo_url: z.string().url().or(z.literal("")).optional(),
  logo_url: z.string().url().or(z.literal("")).optional(),
  bio: z.string().max(1000).optional(),
  location: z.string().max(200).optional(),
  social_links: z.object({
    instagram: z.string().max(200).optional(),
    website: z.string().max(200).optional(),
    tiktok: z.string().max(200).optional(),
  }).optional(),
  portfolio_urls: z.array(z.string().url()).max(10).optional(),
});

export const submitKycApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => kycSchema.parse(d))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const patch = {
      user_id: userId,
      store_name: data.store_name,
      full_name: data.full_name,
      email: data.email,
      phone: data.phone,
      address: data.address,
      gov_id_url: data.gov_id_url || null,
      business_reg_url: data.business_reg_url || null,
      bank_details: data.bank_details ?? null,
      profile_photo_url: data.profile_photo_url || null,
      logo_url: data.logo_url || null,
      bio: data.bio ?? null,
      location: data.location ?? null,
      social_links: data.social_links ?? null,
      portfolio_urls: data.portfolio_urls ?? [],
      status: "under_review" as const,
      submitted_at: new Date().toISOString(),
      rejection_reason: null,
    };
    const { error } = await supabase.from("sellers").upsert(patch, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getMyKyc = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("sellers")
      .select("*").eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  });

export const getMyTrustScore = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("seller_trust_scores")
      .select("*").eq("seller_id", context.userId).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  });
