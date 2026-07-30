
-- ============= ENUMS =============
CREATE TYPE public.seller_status AS ENUM ('pending','under_review','approved','rejected','suspended');
CREATE TYPE public.seller_badge_type AS ENUM (
  'verified_seller','top_rated','premium_boutique','handmade_expert',
  'fast_delivery','trending_designer','premium_partner','best_seller'
);

-- ============= EXTEND sellers =============
ALTER TABLE public.sellers
  ADD COLUMN full_name text,
  ADD COLUMN email text,
  ADD COLUMN phone text,
  ADD COLUMN address text,
  ADD COLUMN gov_id_url text,
  ADD COLUMN business_reg_url text,
  ADD COLUMN bank_details jsonb,
  ADD COLUMN profile_photo_url text,
  ADD COLUMN logo_url text,
  ADD COLUMN social_links jsonb,
  ADD COLUMN portfolio_urls text[] DEFAULT '{}',
  ADD COLUMN status public.seller_status NOT NULL DEFAULT 'pending',
  ADD COLUMN rejection_reason text,
  ADD COLUMN submitted_at timestamptz,
  ADD COLUMN reviewed_at timestamptz,
  ADD COLUMN reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

UPDATE public.sellers SET status = 'approved' WHERE verified = true;
CREATE INDEX sellers_status_idx ON public.sellers(status);

-- ============= seller_badges =============
CREATE TABLE public.seller_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(user_id) ON DELETE CASCADE,
  badge public.seller_badge_type NOT NULL,
  awarded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(seller_id, badge)
);
GRANT SELECT ON public.seller_badges TO anon, authenticated;
GRANT ALL ON public.seller_badges TO service_role;
ALTER TABLE public.seller_badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "badges public read" ON public.seller_badges FOR SELECT USING (true);
CREATE POLICY "badges admin manage" ON public.seller_badges
  FOR ALL USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE INDEX seller_badges_seller_idx ON public.seller_badges(seller_id);

-- ============= admin_audit_log =============
CREATE TABLE public.admin_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_type text,
  target_id text,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.admin_audit_log TO authenticated;
GRANT ALL ON public.admin_audit_log TO service_role;
ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "audit admin read" ON public.admin_audit_log FOR SELECT
  USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "audit admin insert" ON public.admin_audit_log FOR INSERT
  WITH CHECK (public.has_role(auth.uid(),'admin') AND admin_id = auth.uid());
CREATE INDEX admin_audit_created_idx ON public.admin_audit_log(created_at DESC);

-- ============= customer_blocks =============
CREATE TABLE public.customer_blocks (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text,
  blocked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.customer_blocks TO authenticated;
GRANT ALL ON public.customer_blocks TO service_role;
ALTER TABLE public.customer_blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "blocks admin manage" ON public.customer_blocks
  FOR ALL USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "blocks self read" ON public.customer_blocks FOR SELECT
  USING (auth.uid() = user_id);

-- ============= Live trust score view =============
CREATE OR REPLACE VIEW public.seller_trust_scores
WITH (security_invoker = true) AS
SELECT
  s.user_id AS seller_id,
  s.status,
  COALESCE(rv.avg_rating, 0)::numeric(3,2) AS avg_rating,
  COALESCE(rv.review_count, 0)::int AS review_count,
  COALESCE(od.orders_total, 0)::int AS orders_total,
  COALESCE(od.orders_cancelled, 0)::int AS orders_cancelled,
  COALESCE(od.orders_delivered, 0)::int AS orders_delivered,
  EXTRACT(EPOCH FROM (now() - s.created_at))/86400 AS account_age_days,
  LEAST(100, GREATEST(0, ROUND(
      (COALESCE(rv.avg_rating,0) * 12)
    + (CASE WHEN s.status='approved' THEN 15 ELSE 0 END)
    + LEAST(15, COALESCE(od.orders_delivered,0) * 1.0)
    - LEAST(20, COALESCE(od.orders_cancelled,0) * 3.0)
    + LEAST(10, EXTRACT(EPOCH FROM (now() - s.created_at))/86400 / 30)
  )))::int AS trust_score
FROM public.sellers s
LEFT JOIN (
  SELECT p.seller_id, AVG(r.rating) avg_rating, COUNT(*) review_count
  FROM public.reviews r JOIN public.products p ON p.id = r.product_id
  GROUP BY p.seller_id
) rv ON rv.seller_id = s.user_id
LEFT JOIN (
  SELECT oi.seller_id,
    COUNT(*) orders_total,
    COUNT(*) FILTER (WHERE o.status='cancelled') orders_cancelled,
    COUNT(*) FILTER (WHERE o.status='delivered') orders_delivered
  FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id
  GROUP BY oi.seller_id
) od ON od.seller_id = s.user_id;

GRANT SELECT ON public.seller_trust_scores TO authenticated, service_role;

-- ============= Publish gate =============
CREATE OR REPLACE FUNCTION public.enforce_seller_approved_for_publish()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE seller_status public.seller_status;
BEGIN
  IF NEW.status = 'published' THEN
    SELECT status INTO seller_status FROM public.sellers WHERE user_id = NEW.seller_id;
    IF seller_status IS DISTINCT FROM 'approved' THEN
      RAISE EXCEPTION 'Seller must be approved to publish products (current status: %)', COALESCE(seller_status::text,'none');
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.enforce_seller_approved_for_publish() FROM public, anon, authenticated;

CREATE TRIGGER products_publish_gate
  BEFORE INSERT OR UPDATE OF status ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.enforce_seller_approved_for_publish();

-- ============= Bootstrap first admin =============
CREATE OR REPLACE FUNCTION public.bootstrap_first_admin(target_email text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE target_id uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    RETURN 'An admin already exists; refusing to bootstrap.';
  END IF;
  SELECT id INTO target_id FROM auth.users WHERE email = target_email LIMIT 1;
  IF target_id IS NULL THEN
    RETURN 'No user found with that email. Sign up first at /auth.';
  END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (target_id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  RETURN 'Promoted ' || target_email || ' to admin.';
END $$;
REVOKE EXECUTE ON FUNCTION public.bootstrap_first_admin(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.bootstrap_first_admin(text) TO authenticated;

-- ============= Storage policies on seller-documents (bucket already exists) =============
CREATE POLICY "kyc owner read" ON storage.objects FOR SELECT
  USING (bucket_id = 'seller-documents' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "kyc owner write" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'seller-documents' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "kyc owner update" ON storage.objects FOR UPDATE
  USING (bucket_id = 'seller-documents' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "kyc owner delete" ON storage.objects FOR DELETE
  USING (bucket_id = 'seller-documents' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "kyc admin read" ON storage.objects FOR SELECT
  USING (bucket_id = 'seller-documents' AND public.has_role(auth.uid(),'admin'));
