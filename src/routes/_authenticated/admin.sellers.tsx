import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery, useQueryClient, queryOptions } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin-shell";
import { adminListSellers, adminSetSellerStatus, adminAssignBadge, adminRemoveBadge } from "@/lib/admin.functions";
import { ALL_BADGES, BADGE_META, SellerBadgeRow } from "@/components/seller-badges";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/sellers")({
  component: SellersAdmin,
  head: () => ({ meta: [{ title: "Sellers — Loome Admin" }, { name: "robots", content: "noindex, nofollow" }] }),
});

function SellersAdmin() {
  const listFn = useServerFn(adminListSellers);
  const setStatusFn = useServerFn(adminSetSellerStatus);
  const assignBadgeFn = useServerFn(adminAssignBadge);
  const removeBadgeFn = useServerFn(adminRemoveBadge);
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(queryOptions({ queryKey: ["admin-sellers"], queryFn: () => listFn() }));
  const [filter, setFilter] = useState<string>("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const filtered = data.filter((s: any) => filter === "all" ? true : s.status === filter);

  async function updateStatus(id: string, status: string, reason?: string) {
    try { await setStatusFn({ data: { seller_id: id, status: status as any, reason } }); toast.success(`Seller ${status}`); qc.invalidateQueries({ queryKey: ["admin-sellers"] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  }
  async function toggleBadge(id: string, badge: string, has: boolean) {
    try {
      if (has) await removeBadgeFn({ data: { seller_id: id, badge: badge as any } });
      else await assignBadgeFn({ data: { seller_id: id, badge: badge as any } });
      qc.invalidateQueries({ queryKey: ["admin-sellers"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  }

  return (
    <AdminShell title="Sellers & verification">
      <div className="mb-4 flex flex-wrap gap-2">
        {["all","pending","under_review","approved","rejected","suspended"].map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`rounded-full border px-3 py-1 text-xs capitalize transition ${filter === s ? "border-ink bg-ink text-cream" : "border-border/60 bg-white hover:bg-secondary"}`}>
            {s.replace("_"," ")} {s !== "all" && `(${data.filter((x: any) => x.status === s).length})`}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border/70 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-border/60 bg-secondary/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Store</th><th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Status</th><th className="px-4 py-3">Trust</th>
              <th className="px-4 py-3">Badges</th><th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((s: any) => (
              <>
                <tr key={s.user_id} className="border-b border-border/40 last:border-0">
                  <td className="px-4 py-3">
                    <div className="font-medium">{s.store_name}</div>
                    <div className="text-xs text-muted-foreground">{s.full_name || "—"}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div>{s.email || "—"}</div>
                    <div className="text-muted-foreground">{s.phone || "—"}</div>
                  </td>
                  <td className="px-4 py-3"><StatusChip status={s.status} /></td>
                  <td className="px-4 py-3"><span className="font-mono text-sm">{s.trust_score}</span><span className="text-muted-foreground">/100</span></td>
                  <td className="px-4 py-3"><SellerBadgeRow badges={s.badges} /></td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="outline" size="sm" onClick={() => setExpanded(expanded === s.user_id ? null : s.user_id)}>
                      {expanded === s.user_id ? "Close" : "Manage"}
                    </Button>
                  </td>
                </tr>
                {expanded === s.user_id && (
                  <tr className="border-b border-border/40 bg-secondary/20">
                    <td colSpan={6} className="px-4 py-5">
                      <div className="grid gap-6 lg:grid-cols-2">
                        <div>
                          <h3 className="text-sm font-medium">Actions</h3>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button size="sm" onClick={() => updateStatus(s.user_id, "approved")}>Approve</Button>
                            <Button size="sm" variant="outline" onClick={() => updateStatus(s.user_id, "under_review")}>Mark under review</Button>
                            <Button size="sm" variant="outline" onClick={() => updateStatus(s.user_id, "suspended")}>Suspend</Button>
                          </div>
                          <div className="mt-4">
                            <label className="text-xs text-muted-foreground">Reject with reason</label>
                            <div className="mt-1 flex gap-2">
                              <input type="text" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Reason shown to seller" className="flex-1 rounded-md border border-border bg-white px-3 py-1.5 text-sm" />
                              <Button size="sm" variant="destructive" onClick={() => { updateStatus(s.user_id, "rejected", rejectReason); setRejectReason(""); }}>Reject</Button>
                            </div>
                          </div>
                          {s.rejection_reason && (
                            <p className="mt-3 rounded-md bg-red-50 p-2 text-xs text-red-700">Last rejection: {s.rejection_reason}</p>
                          )}
                        </div>
                        <div>
                          <h3 className="text-sm font-medium">Trust badges</h3>
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            {ALL_BADGES.map((b) => {
                              const has = s.badges.includes(b);
                              const meta = BADGE_META[b];
                              const Icon = meta.icon;
                              return (
                                <button key={b} onClick={() => toggleBadge(s.user_id, b, has)}
                                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs transition ${has ? "border-ink bg-ink text-cream" : "border-border/60 bg-white hover:bg-secondary"}`}>
                                  <span className="inline-flex items-center gap-1.5"><Icon className="h-3.5 w-3.5" />{meta.label}</span>
                                  <span className="text-[10px]">{has ? "✓" : "+"}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
            {!filtered.length && <tr><td colSpan={6} className="px-4 py-12 text-center text-sm text-muted-foreground">No sellers in this bucket.</td></tr>}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}

function StatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-slate-100 text-slate-700",
    under_review: "bg-amber-100 text-amber-700",
    approved: "bg-emerald-100 text-emerald-700",
    rejected: "bg-red-100 text-red-700",
    suspended: "bg-neutral-800 text-white",
  };
  return <span className={`rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wider ${map[status] ?? "bg-secondary"}`}>{status.replace("_"," ")}</span>;
}
