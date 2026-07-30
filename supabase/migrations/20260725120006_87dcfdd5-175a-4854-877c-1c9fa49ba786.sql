-- ============ Production tracking ============
DO $$ BEGIN
  CREATE TYPE public.production_stage AS ENUM (
    'accepted','measurements_confirmed','fabric_purchased','pattern_design','cutting',
    'stitching','embroidery','quality_check','packaging','pickup_scheduled',
    'out_for_delivery','delivered'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS production_stage public.production_stage NOT NULL DEFAULT 'accepted';

CREATE TABLE IF NOT EXISTS public.production_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  stage public.production_stage NOT NULL,
  note text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS production_events_order_idx ON public.production_events(order_id, created_at);

GRANT SELECT, INSERT ON public.production_events TO authenticated;
GRANT ALL ON public.production_events TO service_role;
ALTER TABLE public.production_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "production events readable by order parties"
ON public.production_events FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(),'admin')
  OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.order_id = production_events.order_id AND oi.seller_id = auth.uid())
);

CREATE POLICY "sellers and admins add production events"
ON public.production_events FOR INSERT TO authenticated
WITH CHECK (
  created_by = auth.uid() AND (
    public.has_role(auth.uid(),'admin')
    OR EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.order_id = production_events.order_id AND oi.seller_id = auth.uid())
  )
);

-- keep orders.production_stage in sync + notify the customer
CREATE OR REPLACE FUNCTION public.sync_order_production_stage()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cust uuid;
BEGIN
  UPDATE public.orders SET production_stage = NEW.stage, updated_at = now()
  WHERE id = NEW.order_id RETURNING customer_id INTO cust;

  IF cust IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, kind, title, body, link)
    VALUES (cust, 'order_stage', 'Your order moved to ' || replace(NEW.stage::text,'_',' '),
            COALESCE(NEW.note,''), '/account');
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_sync_order_production_stage ON public.production_events;
CREATE TRIGGER trg_sync_order_production_stage
AFTER INSERT ON public.production_events
FOR EACH ROW EXECUTE FUNCTION public.sync_order_production_stage();

ALTER PUBLICATION supabase_realtime ADD TABLE public.production_events;

-- ============ Designer portfolio ============
ALTER TABLE public.sellers
  ADD COLUMN IF NOT EXISTS story text,
  ADD COLUMN IF NOT EXISTS years_experience integer,
  ADD COLUMN IF NOT EXISTS specializations text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS certifications text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS gallery_urls text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS intro_video_url text,
  ADD COLUMN IF NOT EXISTS response_time_mins integer,
  ADD COLUMN IF NOT EXISTS completion_rate numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS delivery_success_rate numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS seller_level text NOT NULL DEFAULT 'new';

-- ============ Loome Studio drafts ============
CREATE TABLE IF NOT EXISTS public.design_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL DEFAULT 'Untitled design',
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  estimated_price numeric,
  estimated_days integer,
  sustainability_score integer,
  matched_seller_id uuid,
  ai_notes text,
  status text NOT NULL DEFAULT 'draft',
  share_token uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS design_drafts_user_idx ON public.design_drafts(user_id, updated_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS design_drafts_share_token_idx ON public.design_drafts(share_token);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.design_drafts TO authenticated;
GRANT ALL ON public.design_drafts TO service_role;
ALTER TABLE public.design_drafts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own drafts" ON public.design_drafts FOR ALL TO authenticated
USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP TRIGGER IF EXISTS trg_design_drafts_updated_at ON public.design_drafts;
CREATE TRIGGER trg_design_drafts_updated_at BEFORE UPDATE ON public.design_drafts
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();