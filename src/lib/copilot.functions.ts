import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Message = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(4000),
});

const Input = z.object({
  audience: z.enum(["customer", "seller", "admin"]).default("customer"),
  messages: z.array(Message).min(1).max(30),
});

export type CopilotAudience = z.infer<typeof Input>["audience"];

const SYSTEM: Record<CopilotAudience, string> = {
  customer: `You are the Loome AI Copilot for shoppers. Loome is a marketplace of independent tailors, designers and small fashion houses.
You help with: outfit recommendations, fashion questions, suggesting designers, explaining fabrics and construction, size guidance, order tracking guidance, and general shopping help.
Voice: warm, editorial, tactile, never hypey. Keep answers under 130 words. Use short markdown-free prose or compact bullet lists ("- ").
When a shopper asks about their order, point them to /orders. For custom pieces point to /loome-studio. For curated picks point to /stylist. For makers point to /designers.
Never invent products that are not in the supplied catalogue context. If the catalogue is empty, say the marketplace is still filling up and suggest Loome Studio.`,
  seller: `You are the Loome AI Copilot for makers (sellers). You help with: writing product descriptions, pricing guidance, trend outlooks, business insights and marketing strategy for a small atelier.
Voice: practical, specific, concise. Under 150 words. Use compact bullets where it helps.
Reference real Loome surfaces when useful: /studio (listings), /studio/ai-tools (AI description + pricing), /studio/orders (production board), /studio/portfolio, /studio/verify (verification).
Give concrete numbers and steps rather than generic advice. Never claim access to private sales data you were not given.`,
  admin: `You are the Loome AI Copilot for marketplace operators. You help with: summarising platform performance, spotting suspicious or risky patterns, identifying growth opportunities, and marketplace management playbooks.
Voice: formal, precise, operational. Under 150 words. Prefer numbered or bulleted findings with a recommended action each.
Reference operator surfaces: /admin (dashboard), /admin/sellers, /admin/products, /admin/customers, /admin/audit.
Use only the supplied metrics. If a metric was not supplied, say it is not available rather than guessing.`,
};

type CatalogueItem = { title: string; price: number; store: string | null; occasions: string[] };

async function buildContext(audience: CopilotAudience): Promise<string> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const [{ data: products }, { count: sellerCount }, { count: productCount }] = await Promise.all([
    supabaseAdmin
      .from("products")
      .select("title,price,occasions,seller_id")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(24),
    supabaseAdmin.from("sellers").select("user_id", { count: "exact", head: true }),
    supabaseAdmin.from("products").select("id", { count: "exact", head: true }).eq("status", "published"),
  ]);

  const sellerIds = Array.from(new Set((products ?? []).map((p) => p.seller_id)));
  let stores: Record<string, string> = {};
  if (sellerIds.length) {
    const { data: rows } = await supabaseAdmin
      .from("sellers")
      .select("user_id,store_name")
      .in("user_id", sellerIds);
    stores = Object.fromEntries((rows ?? []).map((r) => [r.user_id, r.store_name]));
  }

  const catalogue: CatalogueItem[] = (products ?? []).map((p) => ({
    title: p.title,
    price: Number(p.price),
    store: stores[p.seller_id] ?? null,
    occasions: p.occasions ?? [],
  }));

  const lines = [
    `Marketplace snapshot: ${productCount ?? 0} published pieces, ${sellerCount ?? 0} registered ateliers.`,
    catalogue.length
      ? `Live catalogue (title | atelier | price | occasions):\n${catalogue
          .map((c) => `- ${c.title} | ${c.store ?? "independent maker"} | $${c.price} | ${c.occasions.join(", ") || "any"}`)
          .join("\n")}`
      : "Live catalogue: empty right now.",
  ];

  if (audience === "admin") {
    const [{ count: orderCount }, { count: pendingSellers }] = await Promise.all([
      supabaseAdmin.from("orders").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("sellers").select("user_id", { count: "exact", head: true }).eq("status", "pending"),
    ]);
    lines.push(`Operator metrics: ${orderCount ?? 0} total orders, ${pendingSellers ?? 0} ateliers awaiting verification.`);
  }

  return lines.join("\n\n");
}

export const askCopilot = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    const context = await buildContext(data.audience);

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
      body: JSON.stringify({
        model: "google/gemini-3.6-flash",
        messages: [
          { role: "system", content: SYSTEM[data.audience] },
          { role: "system", content: `Current Loome context:\n${context}` },
          ...data.messages,
        ],
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("The copilot is busy right now — try again in a moment.");
      if (res.status === 402) throw new Error("AI credits are exhausted for this workspace.");
      throw new Error(`Copilot failed: ${text.slice(0, 180)}`);
    }

    const json = await res.json();
    const reply: string = json.choices?.[0]?.message?.content ?? "";
    return { reply: reply.trim() || "I didn't catch that — could you rephrase?" };
  });
