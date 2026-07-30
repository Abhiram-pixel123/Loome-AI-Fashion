import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.object({
  name: z.string().min(1).max(120),
  category: z.string().min(1).max(80),
  notes: z.string().max(1000).optional().default(""),
});

export const generateProductDescription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": key,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content:
              "You write editorial product copy for Loome, a marketplace of independent tailors and designers. Voice: warm, considered, tactile, no hype. 2 short paragraphs, ~70 words total. No emojis, no headings.",
          },
          {
            role: "user",
            content: `Piece: ${data.name}\nCategory: ${data.category}\nMaker notes: ${data.notes || "n/a"}`,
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
    const description: string = json.choices?.[0]?.message?.content ?? "";
    return { description };
  });

const StylistInput = z.object({
  title: z.string().min(1).max(160),
  maker: z.string().max(160).optional().default(""),
  price: z.number().nonnegative(),
  description: z.string().max(4000).optional().default(""),
});

export const generateStylistNotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => StylistInput.parse(d))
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
              "You are Loome's in-house stylist. Given a garment, write 3 short, tactile styling suggestions and 1 line on care. Use a warm, editorial voice. Format as a compact markdown list with exactly 4 bullets. No headings, no emojis.",
          },
          {
            role: "user",
            content: `Piece: ${data.title}\nMaker: ${data.maker || "n/a"}\nPrice: $${data.price}\nMaker's description: ${data.description || "n/a"}`,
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
    const notes: string = json.choices?.[0]?.message?.content ?? "";
    return { notes };
  });
