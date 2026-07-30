import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShieldCheck, KeyRound } from "lucide-react";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  component: ResetPassword,
  head: () => ({
    meta: [
      { title: "Reset password — Loome" },
      { name: "description", content: "Set a new password for your Loome account." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

function ResetPassword() {
  const nav = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    // Supabase places the recovery session on the URL hash and auto-signs the user in.
    const { data: sub } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) {
        setReady(true);
        if (session?.user) {
          const { data: role } = await supabase
            .from("user_roles").select("role")
            .eq("user_id", session.user.id).eq("role", "admin").maybeSingle();
          setIsAdmin(!!role);
        }
      }
    });
    // Fallback: session may already be present on mount
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) {
        setReady(true);
        const { data: role } = await supabase
          .from("user_roles").select("role")
          .eq("user_id", data.session.user.id).eq("role", "admin").maybeSingle();
        setIsAdmin(!!role);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function updatePassword(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return toast.error("Password must be at least 8 characters.");
    if (password !== confirm) return toast.error("Passwords do not match.");
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Password updated. Please sign in again.");
      await supabase.auth.signOut();
      nav({ to: isAdmin ? "/admin/login" : "/auth" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update password");
    } finally { setLoading(false); }
  }

  return (
    <div className="font-admin min-h-screen bg-gradient-to-br from-ink via-neutral-900 to-black text-cream">
      <div className="mx-auto flex min-h-screen max-w-md items-center justify-center px-6">
        <div className="w-full rounded-2xl border border-cream/10 bg-white/5 p-8 backdrop-blur-xl">
          <div className="mb-6 flex items-center gap-2 text-accent">
            <KeyRound className="h-4 w-4" />
            <span className="text-[10px] uppercase tracking-widest">Reset password</span>
          </div>
          <h1 className="font-admin text-3xl font-semibold">Set a new password</h1>
          <p className="mt-2 text-sm text-cream/60">
            {ready ? "Choose a strong password you haven't used before." : "Verifying your reset link…"}
          </p>

          {ready ? (
            <form onSubmit={updatePassword} className="mt-6 space-y-4">
              <div>
                <Label className="text-cream/70">New password</Label>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8}
                  className="mt-1.5 border-cream/20 bg-white/5 text-cream" />
              </div>
              <div>
                <Label className="text-cream/70">Confirm password</Label>
                <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8}
                  className="mt-1.5 border-cream/20 bg-white/5 text-cream" />
              </div>
              <Button type="submit" disabled={loading} className="w-full rounded-full bg-accent text-ink hover:bg-accent/90">
                {loading ? "Updating…" : "Update password"}
              </Button>
            </form>
          ) : (
            <div className="mt-6 rounded-md bg-white/5 p-3 text-xs text-cream/60">
              If nothing happens, your reset link may have expired. Request a new one from the sign-in page.
            </div>
          )}

          <p className="mt-6 flex items-center justify-between text-xs text-cream/40">
            <Link to="/admin/login" className="inline-flex items-center gap-1 hover:text-cream">
              <ShieldCheck className="h-3 w-3" /> Admin sign in
            </Link>
            <Link to="/auth" className="hover:text-cream">Customer sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
