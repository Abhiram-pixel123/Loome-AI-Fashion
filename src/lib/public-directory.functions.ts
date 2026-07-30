import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const idsSchema = z.object({ ids: z.array(z.string().uuid()).max(200) });
const idSchema = z.object({ id: z.string().uuid() });

export type PublicSeller = {
  user_id: string;
  store_name: string;
  bio: string | null;
  location: string | null;
  specialty: string | null;
  verified: boolean;
  rating: number | null;
};

export type PublicProfile = { id: string; full_name: string | null };

export const getPublicSellersByIds = createServerFn({ method: "POST" })
  .inputValidator((data) => idsSchema.parse(data))
  .handler(async ({ data }): Promise<PublicSeller[]> => {
    if (!data.ids.length) return [];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("sellers")
      .select("user_id,store_name,bio,location,specialty,verified,rating")
      .in("user_id", data.ids);
    if (error) throw new Error(error.message);
    return (rows ?? []) as PublicSeller[];
  });

export const getPublicSellerById = createServerFn({ method: "POST" })
  .inputValidator((data) => idSchema.parse(data))
  .handler(async ({ data }): Promise<PublicSeller | null> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("sellers")
      .select("user_id,store_name,bio,location,specialty,verified,rating")
      .eq("user_id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (row ?? null) as PublicSeller | null;
  });

export const getPublicProfileNames = createServerFn({ method: "POST" })
  .inputValidator((data) => idsSchema.parse(data))
  .handler(async ({ data }): Promise<PublicProfile[]> => {
    if (!data.ids.length) return [];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("profiles")
      .select("id,full_name")
      .in("id", data.ids);
    if (error) throw new Error(error.message);
    return (rows ?? []) as PublicProfile[];
  });

export const listPublicSellers = createServerFn({ method: "GET" })
  .handler(async (): Promise<PublicSeller[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("sellers")
      .select("user_id,store_name,bio,location,specialty,verified,rating")
      .order("verified", { ascending: false })
      .order("rating", { ascending: false })
      .limit(60);
    if (error) throw new Error(error.message);
    return (data ?? []) as PublicSeller[];
  });

export type PublicSellerProduct = {
  id: string;
  title: string;
  price: number;
  images: string[];
};

export const getPublicSellerProducts = createServerFn({ method: "POST" })
  .inputValidator((data) => idSchema.parse(data))
  .handler(async ({ data }): Promise<PublicSellerProduct[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("products")
      .select("id,title,price,images")
      .eq("seller_id", data.id)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(48);
    if (error) throw new Error(error.message);
    return (rows ?? []) as PublicSellerProduct[];
  });

export type PublicProduct = {
  id: string;
  title: string;
  price: number;
  images: string[];
  seller_id: string;
};

export const listPublishedProducts = createServerFn({ method: "GET" })
  .handler(async (): Promise<PublicProduct[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("products")
      .select("id,title,price,images,seller_id")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(48);
    if (error) throw new Error(error.message);
    return (data ?? []) as PublicProduct[];
  });
