
REVOKE EXECUTE ON FUNCTION public.bootstrap_first_admin(text) FROM authenticated;
-- service_role retains execute by default; server functions using the admin client can call it.
