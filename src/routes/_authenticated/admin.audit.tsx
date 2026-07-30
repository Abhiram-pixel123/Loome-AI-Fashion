import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { AdminShell } from "@/components/admin-shell";
import { adminListAudit } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin/audit")({
  component: AuditView,
  head: () => ({ meta: [{ title: "Audit log — Loome Admin" }, { name: "robots", content: "noindex, nofollow" }] }),
});

function AuditView() {
  const fn = useServerFn(adminListAudit);
  const { data } = useSuspenseQuery(queryOptions({ queryKey: ["admin-audit"], queryFn: () => fn() }));

  return (
    <AdminShell title="Audit log">
      <p className="mb-4 text-sm text-muted-foreground">Complete record of admin actions across the marketplace.</p>
      <div className="overflow-hidden rounded-2xl border border-border/70 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-border/60 bg-secondary/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
            <tr><th className="px-4 py-3">When</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Target</th><th className="px-4 py-3">Details</th></tr>
          </thead>
          <tbody>
            {(data as any[]).map((e) => (
              <tr key={e.id} className="border-b border-border/40 last:border-0 align-top">
                <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{new Date(e.created_at).toLocaleString()}</td>
                <td className="px-4 py-3"><span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px]">{e.action}</span></td>
                <td className="px-4 py-3 text-xs">{e.target_type} <span className="text-muted-foreground">{e.target_id?.slice(0,8)}</span></td>
                <td className="px-4 py-3 text-xs text-muted-foreground"><pre className="whitespace-pre-wrap font-mono">{e.details ? JSON.stringify(e.details) : "—"}</pre></td>
              </tr>
            ))}
            {!data.length && <tr><td colSpan={4} className="px-4 py-12 text-center text-sm text-muted-foreground">No actions logged yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
