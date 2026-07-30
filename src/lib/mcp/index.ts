import { auth, defineMcp } from "@lovable.dev/mcp-js";
import searchProducts from "./tools/search-products";
import getProduct from "./tools/get-product";
import listMyOrders from "./tools/list-my-orders";
import getMyCart from "./tools/get-my-cart";
import addToCart from "./tools/add-to-cart";
import getMyMeasurements from "./tools/get-my-measurements";

// The direct Supabase host is the required OAuth issuer — the runtime
// SUPABASE_URL is rewritten to the .lovable.cloud proxy on publish, which
// mcp-js rejects (RFC 8414 issuer mismatch). The project ref is inlined by
// Vite at build time; the fallback keeps the issuer well-formed if the
// literal is unset during manifest extraction.
const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "loome-mcp",
  title: "Loome",
  version: "0.1.0",
  instructions:
    "Tools for Loome, a marketplace of independent tailors and designers. Search and inspect products, and manage the signed-in customer's cart, orders and measurements.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [searchProducts, getProduct, listMyOrders, getMyCart, addToCart, getMyMeasurements],
});
