import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const DescribeInput = z.object({
  image_url: z.string().url(),
  category: z.string().max(80).optional().default(""),
  hint: z.string().max(400).optional().default(""),
});

export const describeProductFromImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => DescribeInput.parse(d))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content:
              "You are a senior fashion copywriter for Loome. Given a garment photo, return STRICT JSON with keys: title (max 80 chars, editorial), description (2 short paragraphs, ~70 words, warm and tactile, no hype, no emojis), keywords (array of 8 short SEO keywords, lowercase, no punctuation). Return only the JSON object.",
          },
          {
            role: "user",
            content: [
              { type: "text", text: `Category: ${data.category || "unknown"}\nMaker notes: ${data.hint || "n/a"}` },
              { type: "image_url", image_url: { url: data.image_url } },
            ],
          },
        ],
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("AI is busy — try again in a moment.");
      if (res.status === 402) throw new Error("AI credits exhausted for this workspace.");
      throw new Error(`AI failed: ${text.slice(0, 200)}`);
    }
    const json = await res.json();
    const raw: string = json.choices?.[0]?.message?.content ?? "";
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return { title: "", description: raw, keywords: [] as string[] };
    try {
      const parsed = JSON.parse(match[0]);
      return {
        title: String(parsed.title ?? "").slice(0, 120),
        description: String(parsed.description ?? ""),
        keywords: Array.isArray(parsed.keywords) ? parsed.keywords.map((k: unknown) => String(k)).slice(0, 12) : [],
      };
    } catch {
      return { title: "", description: raw, keywords: [] as string[] };
    }
  });

const PriceInput = z.object({
  title: z.string().min(1).max(160),
  category: z.string().max(80).optional().default(""),
  material_cost: z.number().nonnegative().optional().default(0),
  notes: z.string().max(600).optional().default(""),
});

export const recommendPricing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => PriceInput.parse(d))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    // Pull recent published prices in the same category (if provided) for grounding
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let comps: Array<{ title: string; price: number }> = [];
    const q = supabaseAdmin.from("products").select("title,price").eq("status", "published").limit(30);
    const { data: rows } = await q;
    comps = (rows ?? []).map((r) => ({ title: r.title, price: r.price }));

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content:
              "You are a pricing analyst for a premium handmade fashion marketplace. Given a piece and comparable listings, suggest a fair listing price in USD. Return STRICT JSON: {\"min\": number, \"suggested\": number, \"max\": number, \"reasoning\": string}. Reasoning is one short sentence.",
          },
          {
            role: "user",
            content: `Piece: ${data.title}\nCategory: ${data.category || "n/a"}\nMaterial cost (USD): ${data.material_cost}\nNotes: ${data.notes || "n/a"}\n\nComparable listings: ${JSON.stringify(comps)}`,
          },
        ],
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("AI is busy — try again in a moment.");
      if (res.status === 402) throw new Error("AI credits exhausted for this workspace.");
      throw new Error(`AI failed: ${text.slice(0, 200)}`);
    }
    const json = await res.json();
    const raw: string = json.choices?.[0]?.message?.content ?? "";
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return { min: 0, suggested: 0, max: 0, reasoning: raw };
    try {
      const p = JSON.parse(match[0]);
      return {
        min: Number(p.min) || 0,
        suggested: Number(p.suggested) || 0,
        max: Number(p.max) || 0,
        reasoning: String(p.reasoning ?? ""),
      };
    } catch {
      return { min: 0, suggested: 0, max: 0, reasoning: raw };
    }
  });
