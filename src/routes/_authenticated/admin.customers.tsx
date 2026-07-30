import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery, useQueryClient, queryOptions } from "@tanstack/react-query";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin-shell";
import { adminListCustomers, adminBlockCustomer, adminUnblockCustomer } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Ban, Check } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/customers")({
  component: CustomersAdmin,
  head: () => ({ meta: [{ title: "Customers — Loome Admin" }, { name: "robots", content: "noindex, nofollow" }] }),
});

function CustomersAdmin() {
  const listFn = useServerFn(adminListCustomers);
  const blockFn = useServerFn(adminBlockCustomer);
  const unblockFn = useServerFn(adminUnblockCustomer);
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(queryOptions({ queryKey: ["admin-customers"], queryFn: () => listFn() }));

  async function block(id: string) {
    const reason = prompt("Reason for blocking (optional):") ?? undefined;
    try { await blockFn({ data: { user_id: id, reason } }); toast.success("Blocked"); qc.invalidateQueries({ queryKey: ["admin-customers"] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  }
  async function unblock(id: string) {
    try { await unblockFn({ data: { user_id: id } }); toast.success("Unblocked"); qc.invalidateQueries({ queryKey: ["admin-customers"] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  }

  return (
    <AdminShell title="Customer management">
      <div className="overflow-hidden rounded-2xl border border-border/70 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-border/60 bg-secondary/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
            <tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Roles</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3">Status</th><th className="px-4 py-3"></th></tr>
          </thead>
          <tbody>
            {(data as any[]).map((u) => (
              <tr key={u.id} className="border-b border-border/40 last:border-0">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {u.avatar_url ? <img src={u.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" /> : <div className="grid h-8 w-8 place-items-center rounded-full bg-secondary text-xs">{(u.full_name || "?").slice(0,1)}</div>}
                    <div><div className="font-medium">{u.full_name || "Unnamed"}</div><div className="text-[10px] text-muted-foreground">{u.id.slice(0,8)}</div></div>
                  </div>
                </td>
                <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{(u.roles ?? []).map((r: string) => <span key={r} className="rounded bg-secondary px-1.5 py-0.5 text-[10px] capitalize">{r}</span>)}</div></td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{new Date(u.created_at).toLocaleDateString()}</td>
                <td className="px-4 py-3">{u.blocked ? <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] uppercase text-red-700">Blocked</span> : <span className="text-xs text-muted-foreground">Active</span>}</td>
                <td className="px-4 py-3 text-right">
                  {u.blocked
                    ? <Button size="sm" variant="outline" onClick={() => unblock(u.id)}><Check className="mr-1 h-3 w-3" /> Unblock</Button>
                    : <Button size="sm" variant="outline" onClick={() => block(u.id)}><Ban className="mr-1 h-3 w-3" /> Block</Button>}
                </td>
              </tr>
            ))}
            {!data.length && <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-muted-foreground">No customers yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
