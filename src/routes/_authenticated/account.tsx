import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/account")({
  component: Account,
  head: () => ({ meta: [{ title: "Your account — Loome" }] }),
});

type Role = "customer" | "seller" | "admin";

function Account() {
  const { user } = Route.useRouteContext();
  const nav = useNavigate();
  const [role, setRole] = useState<Role | null>(null);
  const [profileName, setProfileName] = useState<string>("");

  useEffect(() => {
    (async () => {
      const { data: r } = await supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
      setRole((r?.role as Role) ?? "customer");
      const { data: p } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
      setProfileName(p?.full_name ?? user.email ?? "");
    })();
  }, [user.id, user.email]);

  async function signOut() {
    await supabase.auth.signOut();
    toast.success("Signed out");
    nav({ to: "/" });
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <p className="eyebrow text-accent">Account</p>
        <h1 className="mt-2 font-serif text-4xl">Welcome, {profileName?.split(" ")[0] || "friend"}.</h1>
        <p className="mt-2 text-sm text-muted-foreground">Signed in as {user.email}</p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card title="Orders" body="Track shipments and past orders." to="/account" />
          <Card title="Measurements" body="Your saved sizes for made-to-measure." to="/account" />
          <Card title="Wishlist" body="Pieces you're saving for later." to="/account" />
          {role === "seller" && (
            <Card title="Seller studio" body="Manage your listings and orders." to="/studio" accent />
          )}
          {role === "admin" && (
            <Card title="Admin panel" body="Verify sellers and moderate listings." to="/admin" accent />
          )}
        </div>

        <div className="mt-12">
          <Button variant="outline" className="rounded-full" onClick={signOut}>Sign out</Button>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}

function Card({ title, body, to, accent }: { title: string; body: string; to: string; accent?: boolean }) {
  return (
    <Link to={to} className={`block rounded-2xl border p-6 transition hover:border-accent/40 ${accent ? "border-accent/50 bg-accent/5" : "border-border bg-card"}`}>
      <div className="font-serif text-xl">{title}</div>
      <div className="mt-2 text-sm text-muted-foreground">{body}</div>
    </Link>
  );
}
