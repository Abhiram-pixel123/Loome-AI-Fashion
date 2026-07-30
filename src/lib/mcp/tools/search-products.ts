import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, requireAuth } from "../supabase";

export default defineTool({
  name: "search_products",
  title: "Search Loome products",
  description:
    "Search published products in the Loome marketplace by keyword. Returns id, title, price, and seller for each match.",
  inputSchema: {
    query: z.string().trim().min(1).describe("Text to match against product title or description."),
    limit: z.number().int().min(1).max(50).default(20).describe("Max results (1–50)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ query, limit }, ctx) => {
    const guard = requireAuth(ctx);
    if (guard) return guard;
    const supabase = supabaseForUser(ctx);
    const like = `%${query.replaceAll("%", "").replaceAll(",", " ")}%`;
    const { data, error } = await supabase
      .from("products")
      .select("id, title, price, images, seller_id, description")
      .eq("status", "published")
      .or(`title.ilike.${like},description.ilike.${like}`)
      .limit(limit);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? []) }],
      structuredContent: { results: data ?? [] },
    };
  },
});
