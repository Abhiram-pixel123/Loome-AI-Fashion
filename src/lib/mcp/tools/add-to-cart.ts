import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, requireAuth } from "../supabase";

export default defineTool({
  name: "add_to_cart",
  title: "Add to cart",
  description: "Add a Loome product to the signed-in user's cart, or update its quantity if already present.",
  inputSchema: {
    product_id: z.string().uuid().describe("The product's UUID."),
    qty: z.number().int().min(1).max(50).default(1).describe("Quantity to set for this line (1–50)."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async ({ product_id, qty }, ctx) => {
    const guard = requireAuth(ctx);
    if (guard) return guard;
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("cart_items")
      .upsert(
        { user_id: ctx.getUserId()!, product_id, qty },
        { onConflict: "user_id,product_id" },
      )
      .select()
      .maybeSingle();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: `Cart updated: ${qty} × ${product_id}` }],
      structuredContent: { item: data },
    };
  },
});
