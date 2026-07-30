import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery, useQueryClient, queryOptions } from "@tanstack/react-query";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin-shell";
import { adminListProducts, adminToggleFeatured, adminArchiveProduct } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Star, Archive } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/products")({
  component: ProductsAdmin,
  head: () => ({ meta: [{ title: "Products — Loome Admin" }, { name: "robots", content: "noindex, nofollow" }] }),
});

function ProductsAdmin() {
  const listFn = useServerFn(adminListProducts);
  const toggleFn = useServerFn(adminToggleFeatured);
  const archiveFn = useServerFn(adminArchiveProduct);
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(queryOptions({ queryKey: ["admin-products"], queryFn: () => listFn() }));

  async function toggle(id: string, current: boolean) {
    try { await toggleFn({ data: { id, is_featured: !current } }); qc.invalidateQueries({ queryKey: ["admin-products"] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  }
  async function archive(id: string) {
    if (!confirm("Archive this product? It will be hidden from the marketplace.")) return;
    try { await archiveFn({ data: { id } }); toast.success("Archived"); qc.invalidateQueries({ queryKey: ["admin-products"] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  }

  return (
    <AdminShell title="Products moderation">
      <div className="overflow-hidden rounded-2xl border border-border/70 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-border/60 bg-secondary/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
            <tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Featured</th><th className="px-4 py-3"></th></tr>
          </thead>
          <tbody>
            {(data as any[]).map((p) => (
              <tr key={p.id} className="border-b border-border/40 last:border-0">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {p.images?.[0] ? <img src={p.images[0]} alt="" className="h-10 w-10 rounded object-cover" /> : <div className="h-10 w-10 rounded bg-secondary" />}
                    <div>
                      <div className="font-medium">{p.title}</div>
                      <div className="text-[10px] text-muted-foreground">{new Date(p.created_at).toLocaleDateString()}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">${p.price}</td>
                <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-[10px] uppercase ${p.status === "published" ? "bg-emerald-100 text-emerald-700" : p.status === "draft" ? "bg-slate-100 text-slate-600" : "bg-neutral-200 text-neutral-700"}`}>{p.status}</span></td>
                <td className="px-4 py-3">
                  <button onClick={() => toggle(p.id, p.is_featured)} className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs ${p.is_featured ? "bg-amber-100 text-amber-800" : "bg-secondary text-muted-foreground hover:bg-amber-50"}`}>
                    <Star className={`h-3 w-3 ${p.is_featured ? "fill-amber-500" : ""}`} /> {p.is_featured ? "Featured" : "Feature"}
                  </button>
                </td>
                <td className="px-4 py-3 text-right">
                  <Button size="sm" variant="outline" onClick={() => archive(p.id)}><Archive className="mr-1 h-3 w-3" /> Archive</Button>
                </td>
              </tr>
            ))}
            {!data.length && <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-muted-foreground">No products yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
