import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Search, ShieldCheck, ShoppingBag, Smartphone, User } from "lucide-react";
import type { User as SupaUser } from "@supabase/supabase-js";

const nav = [
  { to: "/collections", label: "Collections" },
  { to: "/designers", label: "Designers" },
  { to: "/occasions", label: "Occasions" },
  { to: "/loome-studio", label: "Loome Studio" },
  { to: "/stylist", label: "AI Stylist" },
  { to: "/journal", label: "Journal" },
] as const;

export function SiteHeader() {
  const [user, setUser] = useState<SupaUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    async function refresh(u: SupaUser | null) {
      setUser(u);
      if (!u) { setIsAdmin(false); return; }
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", u.id).eq("role", "admin").maybeSingle();
      setIsAdmin(!!data);
    }
    supabase.auth.getUser().then(({ data }) => refresh(data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => refresh(s?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="font-serif text-2xl tracking-tight">
          Loome<span className="text-accent">.</span>
        </Link>
        <nav className="hidden items-center gap-8 md:flex">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="text-sm text-foreground/80 transition hover:text-foreground"
              activeProps={{ className: "text-foreground" }}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          <Link
            to="/download"
            className="hidden items-center gap-1 rounded-full border border-border px-3 py-1 text-xs text-foreground/80 transition hover:border-accent hover:text-accent lg:inline-flex"
          >
            <Smartphone className="h-3 w-3" /> Get the app
          </Link>
          <button className="hidden rounded-full p-2 hover:bg-secondary sm:inline-flex" aria-label="Search">
            <Search className="h-4 w-4" />
          </button>

          {isAdmin && (
            <Link to="/admin" className="hidden items-center gap-1 rounded-full border border-accent/30 px-3 py-1 text-xs text-accent hover:bg-accent/10 md:inline-flex" aria-label="Admin">
              <ShieldCheck className="h-3 w-3" /> Admin
            </Link>
          )}
          {user ? (
            <Link to="/account" className="rounded-full p-2 hover:bg-secondary" aria-label="Account">
              <User className="h-4 w-4" />
            </Link>
          ) : (
            <Link to="/auth" className="hidden rounded-full px-4 py-2 text-sm hover:bg-secondary sm:inline-flex">
              Sign in
            </Link>
          )}
          <Link to="/cart" className="rounded-full p-2 hover:bg-secondary" aria-label="Cart">
            <ShoppingBag className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border/60 bg-background">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-5 lg:px-8">
        <div className="md:col-span-2">
          <div className="font-serif text-2xl">Loome<span className="text-accent">.</span></div>
          <p className="mt-3 max-w-xs text-sm text-muted-foreground">
            A marketplace for independent tailors, designers, and small fashion houses.
          </p>
        </div>
        <FooterCol title="Shop" links={[["/collections","Collections"],["/designers","Designers"],["/occasions","Occasions"],["/stylist","AI Stylist"],["/loome-studio","Loome Studio"],["/orders","Order tracking"],["/download","Get the app"]]} />
        <FooterCol title="Coming soon" links={[["/coming-soon/wardrobe","AI Wardrobe"],["/coming-soon/tailor-match","Tailor Match"],["/coming-soon/design-your-own","Design Your Own"],["/coming-soon/community","Community"],["/coming-soon/rewards","Rewards"],["/coming-soon/size","Smart sizing"],["/coming-soon/sustainability","Sustainability"],["/coming-soon/assistant","AI Assistant"]]} />
        <FooterCol title="Sell" links={[["/auth","Become a seller"],["/studio","Seller studio"],["/studio/orders","Production board"],["/studio/portfolio","Portfolio"],["/coming-soon/ai-photography","AI photography"],["/coming-soon/demand-ai","Demand insights"],["/coming-soon/inventory","Inventory AI"],["/coming-soon/business-score","Business score"],["/coming-soon/seller-levels","Seller levels"]]} />
      </div>
      <div className="flex flex-col items-center gap-2 border-t border-border/60 py-6 text-center text-xs text-muted-foreground sm:flex-row sm:justify-between sm:px-6 lg:px-8">
        <span>© {new Date().getFullYear()} Loome. Crafted with intention.</span>
        <Link to="/admin/login" className="inline-flex items-center gap-1 rounded-full border border-border/60 px-3 py-1 text-[10px] uppercase tracking-widest hover:border-accent hover:text-accent">
          Operators portal
        </Link>
      </div>

    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <div className="eyebrow text-muted-foreground">{title}</div>
      <ul className="mt-4 space-y-2 text-sm">
        {links.map(([to, label]) => (
          <li key={label}><Link to={to} className="hover:text-accent">{label}</Link></li>
        ))}
      </ul>
    </div>
  );
}
