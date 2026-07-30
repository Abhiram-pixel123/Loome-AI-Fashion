import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShieldCheck, Lock } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { bootstrapFirstAdmin } from "@/lib/admin.functions";

export const Route = createFileRoute("/admin/login")({
  component: AdminLogin,
  validateSearch: (s: Record<string, unknown>) => ({ reason: typeof s.reason === "string" ? s.reason : undefined }),
  head: () => ({
    meta: [
      { title: "Admin sign in — Loome" },
      { name: "description", content: "Secure entry for Loome marketplace administrators." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

function AdminLogin() {
  const nav = useNavigate();
  const { reason } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [bootstrap, setBootstrap] = useState(false);
  const [bootstrapEmail, setBootstrapEmail] = useState("");
  const [forgot, setForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const bootstrapFn = useServerFn(bootstrapFirstAdmin);

  async function sendReset(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const target = forgotEmail || email;
      if (!target) throw new Error("Enter your admin email first.");
      const { error } = await supabase.auth.resetPasswordForEmail(target, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      toast.success("If that email is registered, a reset link is on its way.");
      setForgot(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send reset email");
    } finally { setLoading(false); }
  }

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id).eq("role", "admin").maybeSingle();
      if (role) nav({ to: "/admin" });
    });
  }, [nav]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const { data: auth, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", auth.user.id).eq("role", "admin").maybeSingle();
      if (!role) { await supabase.auth.signOut(); throw new Error("This account is not an administrator."); }
      toast.success("Welcome to the admin console.");
      nav({ to: "/admin" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign in failed");
    } finally { setLoading(false); }
  }

  async function runBootstrap() {
    setLoading(true);
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) { toast.error("Sign up as a customer at /auth first, then return here."); return; }
      const result = await bootstrapFn({ data: { email: bootstrapEmail || user.user.email! } });
      toast.success(result.message);
      if (result.message.startsWith("Promoted")) nav({ to: "/admin" });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    finally { setLoading(false); }
  }

  return (
    <div className="font-admin min-h-screen bg-gradient-to-br from-ink via-neutral-900 to-black text-cream">
      <div className="mx-auto grid min-h-screen max-w-6xl px-6 lg:grid-cols-2">
        <div className="hidden flex-col justify-between py-14 lg:flex">
          <Link to="/" className="font-admin text-2xl font-semibold">Loome<span className="text-accent">.</span></Link>
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-cream/20 px-3 py-1 text-[10px] uppercase tracking-widest text-accent"><ShieldCheck className="h-3 w-3" /> Restricted access</div>
            <h1 className="mt-6 font-admin text-5xl font-semibold leading-[1.05]">Marketplace<br />control room.</h1>
            <p className="mt-4 max-w-sm text-sm text-cream/60">Verify sellers, moderate listings, watch the numbers. This portal is for Loome operators only.</p>
          </div>
          <p className="text-xs text-cream/40">All access is logged in the audit trail.</p>
        </div>
        <div className="flex items-center justify-center py-14">
          <div className="w-full max-w-sm rounded-2xl border border-cream/10 bg-white/5 p-8 backdrop-blur-xl">
            <div className="mb-6 flex items-center gap-2 text-accent"><Lock className="h-4 w-4" /><span className="text-[10px] uppercase tracking-widest">Admin sign in</span></div>
            <h2 className="font-admin text-3xl font-semibold">Enter the console</h2>
            {reason === "not-admin" && <p className="mt-3 rounded-md bg-red-500/10 p-2 text-xs text-red-200">This account is not an administrator.</p>}
            <form onSubmit={signIn} className="mt-6 space-y-4">
              <div>
                <Label className="text-cream/70">Email</Label>
                <Input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required className="mt-1.5 border-cream/20 bg-white/5 text-cream placeholder:text-cream/30" />
              </div>
              <div>
                <Label className="text-cream/70">Password</Label>
                <Input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required className="mt-1.5 border-cream/20 bg-white/5 text-cream" />
              </div>
              <Button type="submit" disabled={loading} className="w-full rounded-full bg-accent text-ink hover:bg-accent/90">{loading ? "…" : "Sign in"}</Button>
            </form>
            <div className="mt-3 text-right">
              <button type="button" onClick={() => setForgot(!forgot)} className="text-[10px] uppercase tracking-widest text-cream/50 hover:text-cream">
                {forgot ? "Cancel" : "Forgot password?"}
              </button>
            </div>
            {forgot && (
              <form onSubmit={sendReset} className="mt-3 space-y-2 rounded-lg border border-cream/10 bg-white/5 p-3">
                <p className="text-xs text-cream/60">We'll email a secure link to reset your admin password.</p>
                <Input placeholder="admin email" type="email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} className="border-cream/20 bg-white/5 text-cream" />
                <Button type="submit" disabled={loading} variant="outline" className="w-full border-cream/20 text-cream hover:bg-white/10">{loading ? "Sending…" : "Send reset link"}</Button>
              </form>
            )}
            <div className="mt-6 border-t border-cream/10 pt-4">
              <button onClick={() => setBootstrap(!bootstrap)} className="text-[10px] uppercase tracking-widest text-cream/50 hover:text-cream">
                {bootstrap ? "Hide" : "First-time setup"}
              </button>
              {bootstrap && (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-cream/50">Promote the first admin. Only works while no admin exists.</p>
                  <Input placeholder="admin email (defaults to current user)" value={bootstrapEmail} onChange={(e) => setBootstrapEmail(e.target.value)} className="border-cream/20 bg-white/5 text-cream" />
                  <Button type="button" onClick={runBootstrap} variant="outline" className="w-full border-cream/20 text-cream hover:bg-white/10" disabled={loading}>Promote to admin</Button>
                </div>
              )}
            </div>
            <p className="mt-6 text-center text-xs text-cream/40"><Link to="/" className="hover:text-cream">← Back to marketplace</Link></p>
          </div>
        </div>
      </div>
    </div>
  );
}
