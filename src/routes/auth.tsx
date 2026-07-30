import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SiteHeader, SiteFooter } from "@/components/site-header";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  validateSearch: (s: Record<string, unknown>) => ({
    next: typeof s.next === "string" ? s.next : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Sign in — Loome" },
      { name: "description", content: "Sign in or create a Loome account to shop independent ateliers or open a maker studio." },
      { name: "robots", content: "noindex, follow" },
    ],
  }),
});

type Mode = "signin" | "signup";
type Role = "customer" | "seller";

// Only accept same-origin relative paths (must start with '/', not '//' or a full URL).
function safeNext(next: string | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  return next;
}

function AuthPage() {
  const nav = useNavigate();
  const { next } = Route.useSearch();
  const [mode, setMode] = useState<Mode>("signin");
  const [role, setRole] = useState<Role>("customer");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  const nextPath = safeNext(next);

  function goPostAuth() {
    if (nextPath) {
      window.location.href = nextPath;
      return;
    }
    nav({ to: "/account" });
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) goPostAuth();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const returnUrl = nextPath
        ? `${window.location.origin}${nextPath}`
        : window.location.origin;
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: returnUrl,
            data: { full_name: name, requested_role: role },
          },
        });
        if (error) throw error;
        toast.success("Welcome to Loome. Check your inbox to confirm your email.");
        goPostAuth();
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Welcome back.");
        goPostAuth();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setLoading(true);
    try {
      const redirectUri = nextPath
        ? `${window.location.origin}${nextPath}`
        : window.location.origin;
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: redirectUri,
      });
      if (result.error) throw new Error(result.error.message ?? "Google sign-in failed");
      if (result.redirected) return;
      goPostAuth();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Google sign-in failed");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-7xl gap-0 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
        <div className="hidden flex-col justify-between rounded-3xl bg-ink p-12 text-cream lg:flex">
          <div>
            <p className="eyebrow text-accent">Loome</p>
            <h1 className="mt-8 font-serif text-5xl leading-[1.05]">
              Fashion, from the<br />people who make it.
            </h1>
            <p className="mt-6 max-w-sm text-sm text-cream/70">
              Join a marketplace built for independent ateliers and the people who love what they make.
            </p>
          </div>
          <blockquote className="max-w-sm border-l-2 border-accent pl-4 text-sm text-cream/80">
            "Loome gave our small atelier a shopfront and a community. Every order feels personal."
            <footer className="mt-3 text-xs text-cream/50">— Mira, Atelier Mira · Lisbon</footer>
          </blockquote>
        </div>

        <div className="flex items-center justify-center py-12">
          <div className="w-full max-w-md">
            <p className="eyebrow text-accent">{mode === "signin" ? "Welcome back" : "Create account"}</p>
            <h2 className="mt-3 font-serif text-4xl">
              {mode === "signin" ? "Sign in to Loome" : "Join Loome"}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {mode === "signin" ? "New here?" : "Have an account?"}{" "}
              <button
                type="button"
                className="text-accent underline-offset-4 hover:underline"
                onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              >
                {mode === "signin" ? "Create an account" : "Sign in"}
              </button>
            </p>

            <Button type="button" variant="outline" className="mt-8 w-full rounded-full" onClick={handleGoogle} disabled={loading}>
              Continue with Google
            </Button>
            <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
              <div className="h-px flex-1 bg-border" /> or <div className="h-px flex-1 bg-border" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <>
                  <div>
                    <Label htmlFor="name">Full name</Label>
                    <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required className="mt-1.5" />
                  </div>
                  <div>
                    <Label>I'm joining as</Label>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      {(["customer","seller"] as Role[]).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRole(r)}
                          className={`rounded-lg border p-3 text-left text-sm capitalize transition ${role===r ? "border-accent bg-accent/10" : "border-border hover:bg-secondary"}`}
                        >
                          <div className="font-medium">{r === "customer" ? "A customer" : "A maker"}</div>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            {r === "customer" ? "Discover & shop" : "Sell your work"}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} className="mt-1.5" />
              </div>
              <Button type="submit" disabled={loading} className="w-full rounded-full">
                {loading ? "…" : mode === "signin" ? "Sign in" : "Create account"}
              </Button>
            </form>

            <p className="mt-6 text-center text-xs text-muted-foreground">
              By continuing you agree to our <Link to="/" className="underline underline-offset-2">terms</Link> and <Link to="/" className="underline underline-offset-2">privacy policy</Link>.
            </p>
          </div>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
