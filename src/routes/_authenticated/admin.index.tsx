import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { AdminShell } from "@/components/admin-shell";
import { getAdminStats } from "@/lib/admin.functions";
import { DollarSign, ShoppingBag, Users, UserCog, Package, TrendingUp, Clock, Sparkles, ShieldCheck, Crown, ArrowUpRight, Bell } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: AdminDashboard,
  head: () => ({ meta: [{ title: "Admin dashboard — Loome" }, { name: "robots", content: "noindex, nofollow" }] }),
});

function AdminDashboard() {
  const fn = useServerFn(getAdminStats);
  const { data } = useSuspenseQuery(queryOptions({ queryKey: ["admin-stats"], queryFn: () => fn() }));
  const kpis = [
    { label: "Total revenue", value: `$${data.revenue.toLocaleString()}`, icon: DollarSign, hint: "All-time gross" },
    { label: "Today's sales", value: `$${data.todaySales.toLocaleString()}`, icon: TrendingUp, hint: "Since midnight" },
    { label: "Total orders", value: data.orders, icon: ShoppingBag },
    { label: "Customers", value: data.customers, icon: Users },
    { label: "Total sellers", value: data.sellers, icon: UserCog },
    { label: "Verified sellers", value: data.verified, icon: ShieldCheck, hint: `${data.sellers ? Math.round((data.verified / data.sellers) * 100) : 0}% verified` },
    { label: "Pending approvals", value: data.sellersPending, icon: Clock, hint: "Awaiting review", urgent: data.sellersPending > 0 },
    { label: "Active products", value: data.productsActive, icon: Sparkles, hint: `${data.products} total` },
  ];
  return (
    <AdminShell title="Marketplace overview">
      <AdminHero
        sellersPending={data.sellersPending}
        revenue={data.revenue}
        todaySales={data.todaySales}
      />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className={`relative overflow-hidden rounded-2xl border p-5 shadow-sm transition hover:shadow-md ${k.urgent ? "border-accent/40 bg-accent/5" : "border-border/70 bg-white"}`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{k.label}</p>
                  <p className="mt-2 font-admin text-3xl font-semibold leading-none">{k.value}</p>
                  {k.hint && <p className="mt-2 text-[11px] text-muted-foreground">{k.hint}</p>}
                </div>
                <div className={`rounded-full p-2 ${k.urgent ? "bg-accent/15 text-accent" : "bg-secondary text-muted-foreground"}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="pointer-events-none absolute -bottom-16 -right-16 h-40 w-40 rounded-full bg-gradient-to-br from-accent/10 to-transparent" />
            </div>
          );
        })}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-border/70 bg-white p-6 lg:col-span-2">
          <h2 className="font-admin text-xl font-semibold">Marketplace health</h2>
          <p className="mt-1 text-sm text-muted-foreground">Verification, listings, and buyer activity at a glance.</p>
          <div className="mt-6 space-y-4">
            <HealthBar label="Verified sellers" value={data.verified} total={Math.max(1, data.sellers)} />
            <HealthBar label="Published products" value={data.productsActive} total={Math.max(1, data.products)} />
            <HealthBar label="Pending review" value={data.sellersPending} total={Math.max(1, data.sellers)} tone="warn" />
          </div>
        </div>
        <div className="rounded-2xl border border-border/70 bg-white p-6">
          <h2 className="font-admin text-xl font-semibold">Quick actions</h2>
          <div className="mt-4 space-y-2 text-sm">
            <a href="/admin/sellers" className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2 hover:bg-secondary"><span>Review pending sellers</span><span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] text-accent">{data.sellersPending}</span></a>
            <a href="/admin/products" className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2 hover:bg-secondary"><span>Moderate products</span><Package className="h-3.5 w-3.5" /></a>
            <a href="/admin/customers" className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2 hover:bg-secondary"><span>Manage customers</span><Users className="h-3.5 w-3.5" /></a>
            <a href="/admin/audit" className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2 hover:bg-secondary"><span>View audit log</span><Clock className="h-3.5 w-3.5" /></a>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}

function HealthBar({ label, value, total, tone }: { label: string; value: number; total: number; tone?: "warn" }) {
  const pct = Math.min(100, Math.round((value / total) * 100));
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">{value} / {total}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-secondary">
        <div className={`h-full rounded-full ${tone === "warn" ? "bg-accent" : "bg-ink"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function AdminHero({ sellersPending, revenue, todaySales }: { sellersPending: number; revenue: number; todaySales: number }) {
  const now = new Date();
  const greeting = now.getHours() < 12 ? "Good morning" : now.getHours() < 18 ? "Good afternoon" : "Good evening";
  const date = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  return (
    <section
      aria-label="Admin welcome"
      className="relative overflow-hidden rounded-3xl border border-ink/10 bg-ink text-cream shadow-[0_20px_60px_-30px_rgba(0,0,0,0.5)]"
    >
      {/* Decorative layers */}
      <div className="pointer-events-none absolute inset-0 opacity-70"
           style={{ background: "radial-gradient(1200px 400px at 100% -20%, oklch(0.72 0.14 45 / 0.35), transparent 60%), radial-gradient(800px 300px at -10% 120%, oklch(0.72 0.14 45 / 0.25), transparent 60%)" }} />
      <div className="pointer-events-none absolute inset-0 opacity-[0.06]"
           style={{ backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)", backgroundSize: "18px 18px" }} />

      <div className="relative grid gap-8 p-8 sm:p-10 lg:grid-cols-[1.4fr_1fr] lg:p-12">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-cream/20 bg-cream/5 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-cream/80 backdrop-blur">
            <Crown className="h-3 w-3 text-accent" />
            Owner console · Restricted access
          </div>
          <h2 className="mt-5 font-admin text-4xl font-semibold leading-tight sm:text-5xl">
            {greeting}. The atelier is yours to command.
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-cream/70">
            {date} — a private cockpit for Loome. Approve makers, curate the storefront, and keep the marketplace worthy of the pieces it carries.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <a href="/admin/sellers"
               className="group inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-ink transition hover:bg-accent/90">
              Review pending makers
              <span className="rounded-full bg-ink/15 px-2 py-0.5 text-[10px]">{sellersPending}</span>
              <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
            <a href="/admin/products"
               className="inline-flex items-center gap-2 rounded-full border border-cream/25 bg-cream/5 px-5 py-2.5 text-sm text-cream backdrop-blur transition hover:bg-cream/10">
              Curate storefront
            </a>
            <a href="/admin/audit"
               className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm text-cream/70 transition hover:text-cream">
              <Bell className="h-3.5 w-3.5" /> Audit trail
            </a>
          </div>
        </div>

        {/* Right rail — pulse card */}
        <div className="relative">
          <div className="rounded-2xl border border-cream/15 bg-cream/[0.04] p-6 backdrop-blur">
            <p className="text-[10px] uppercase tracking-[0.2em] text-cream/60">Today's pulse</p>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-admin text-4xl font-semibold text-cream">${todaySales.toLocaleString()}</span>
              <span className="text-xs text-cream/60">gross today</span>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-cream/10 pt-5 text-xs">
              <div>
                <p className="text-cream/60">All-time revenue</p>
                <p className="mt-1 font-admin text-lg font-semibold text-cream">${revenue.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-cream/60">Awaiting review</p>
                <p className={`mt-1 font-admin text-lg font-semibold ${sellersPending > 0 ? "text-accent" : "text-cream"}`}>{sellersPending}</p>
              </div>
            </div>
          </div>
          <div className="pointer-events-none absolute -right-6 -top-6 hidden h-24 w-24 rounded-full border border-cream/10 lg:block" />
          <div className="pointer-events-none absolute -bottom-8 -left-8 hidden h-32 w-32 rounded-full border border-cream/10 lg:block" />
        </div>
      </div>
    </section>
  );
}

