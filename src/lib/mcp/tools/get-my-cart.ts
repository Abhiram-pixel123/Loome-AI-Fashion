import { defineTool } from "@lovable.dev/mcp-js";
import { supabaseForUser, requireAuth } from "../supabase";

export default defineTool({
  name: "get_my_cart",
  title: "Get my cart",
  description: "Return the current signed-in user's Loome cart contents with product details and a computed subtotal.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    const guard = requireAuth(ctx);
    if (guard) return guard;
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("cart_items")
      .select("product_id, qty, created_at, products(id, title, price, images, status)")
      .order("created_at", { ascending: false });
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const items = data ?? [];
    const subtotal = items.reduce((sum, r) => {
      const price = Number(r.products?.price ?? 0);
      return sum + price * r.qty;
    }, 0);
    return {
      content: [{ type: "text", text: JSON.stringify({ items, subtotal }) }],
      structuredContent: { items, subtotal },
    };
  },
});
