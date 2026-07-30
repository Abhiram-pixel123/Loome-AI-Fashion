import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

// Cache the admin check per user so nav between admin pages is instant.
let adminCache: { userId: string; ok: boolean } | null = null;

export const Route = createFileRoute("/_authenticated/admin")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const userId = (context as any).user?.id;
    if (!userId) throw redirect({ to: "/admin/login" });
    const cached = adminCache;
    if (cached && cached.userId === userId) {
      if (!cached.ok) throw redirect({ to: "/admin/login", search: { reason: "not-admin" } as any });
      return;
    }

    const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
    adminCache = { userId, ok: !!data };
    if (!data) throw redirect({ to: "/admin/login", search: { reason: "not-admin" } as any });
  },
  component: () => <Outlet />,
});

