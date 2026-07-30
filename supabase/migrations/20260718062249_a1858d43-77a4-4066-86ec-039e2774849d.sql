
-- 1) profiles: restrict SELECT to authenticated users
DROP POLICY IF EXISTS "profiles public read" ON public.profiles;
CREATE POLICY "profiles authenticated read"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

-- 2) sellers: drop public read; keep authenticated read; expose safe public view
DROP POLICY IF EXISTS "sellers public read" ON public.sellers;
CREATE POLICY "sellers authenticated read"
  ON public.sellers FOR SELECT
  TO authenticated
  USING (true);

CREATE OR REPLACE VIEW public.sellers_public AS
  SELECT user_id, store_name, bio, location, specialty, verified, rating, banner_url, created_at
  FROM public.sellers;

-- View runs with definer rights (owner = postgres) so anon can read safe columns
-- without needing SELECT on the base table.
ALTER VIEW public.sellers_public SET (security_invoker = off);
GRANT SELECT ON public.sellers_public TO anon, authenticated;

-- 3) has_role: switch to SECURITY INVOKER (policies only ever check the caller's own roles,
-- which is permitted by the "user_roles self read" policy).
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$function$;
