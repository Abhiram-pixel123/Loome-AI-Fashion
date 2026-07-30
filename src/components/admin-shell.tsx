import { Link, useRouterState } from "@tanstack/react-router";
import { LayoutDashboard, Users, ShoppingBag, UserCog, ScrollText, ShieldCheck, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { ReactNode } from "react";

const nav: { to: string; label: string; icon: any; exact?: boolean }[] = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/admin/sellers", label: "Sellers", icon: UserCog },
  { to: "/admin/products", label: "Products", icon: ShoppingBag },
  { to: "/admin/customers", label: "Customers", icon: Users },
  { to: "/admin/audit", label: "Audit log", icon: ScrollText },
];

export function AdminShell({ children, title }: { children: ReactNode; title: string }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <div className="font-admin min-h-screen bg-[oklch(0.97_0.005_60)] text-foreground">
      <div className="grid min-h-screen lg:grid-cols-[240px_1fr]">
        <aside className="hidden border-r border-border/60 bg-white/60 backdrop-blur lg:flex lg:flex-col">
          <div className="px-6 py-6">
            <Link to="/" className="font-admin text-2xl font-semibold">Loome<span className="text-accent">.</span></Link>
            <div className="mt-1 flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
              <ShieldCheck className="h-3 w-3 text-accent" /> Admin console
            </div>
          </div>
          <nav className="flex-1 px-3">
            {nav.map((n) => {
              const active = n.exact ? path === n.to : path.startsWith(n.to);
              const Icon = n.icon;
              return (
                <Link key={n.to} to={n.to} preload="intent"
                  className={`group my-0.5 flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${active ? "bg-ink text-cream" : "text-foreground/70 hover:bg-secondary hover:text-foreground"}`}>
                  <Icon className="h-4 w-4" /> {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="border-t border-border/60 p-3">
            <button
              onClick={async () => { await supabase.auth.signOut(); window.location.href = "/"; }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-foreground/70 hover:bg-secondary hover:text-foreground">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </aside>
        <main className="flex min-w-0 flex-col">
          <header className="sticky top-0 z-30 border-b border-border/60 bg-white/80 backdrop-blur">
            <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-8">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-widest text-accent">Loome Admin</p>
                <h1 className="font-admin truncate text-lg font-semibold leading-none">{title}</h1>
              </div>
              <button
                onClick={async () => { await supabase.auth.signOut(); window.location.href = "/"; }}
                className="flex shrink-0 items-center gap-1.5 rounded-full border border-border/60 px-3 py-1.5 text-xs text-foreground/70 lg:hidden">
                <LogOut className="h-3.5 w-3.5" /> Exit
              </button>
            </div>
            <nav className="admin-tabs flex items-center gap-2 overflow-x-auto px-4 pb-2 lg:hidden">
              {nav.map((n) => {
                const active = n.exact ? path === n.to : path.startsWith(n.to);
                const Icon = n.icon;
                return (
                  <Link key={n.to} to={n.to} preload="intent"
                    className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${active ? "border-ink bg-ink text-cream" : "border-border/60 bg-white/60 text-foreground/70"}`}>
                    <Icon className="h-3.5 w-3.5" /> {n.label}
                  </Link>
                );
              })}
            </nav>
          </header>
          <div className="flex-1 p-4 sm:p-8">{children}</div>
        </main>

      </div>
    </div>
  );
}
