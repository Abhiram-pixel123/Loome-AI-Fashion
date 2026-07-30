import { defineTool } from "@lovable.dev/mcp-js";
import { supabaseForUser, requireAuth } from "../supabase";

export default defineTool({
  name: "get_my_measurements",
  title: "Get my measurements",
  description: "Return the signed-in user's saved body measurements profile stored on Loome.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    const guard = requireAuth(ctx);
    if (guard) return guard;
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("measurements")
      .select("data, updated_at")
      .maybeSingle();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? {}) }],
      structuredContent: { measurements: data },
    };
  },
});
