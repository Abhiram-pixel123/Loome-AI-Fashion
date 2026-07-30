
-- Extend products for occasions & tags (optional, backward compatible)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS occasions text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS products_occasions_idx ON public.products USING gin (occasions);
CREATE INDEX IF NOT EXISTS products_tags_idx ON public.products USING gin (tags);

-- Stylist quiz profiles ---------------------------------------------------
CREATE TABLE IF NOT EXISTS public.stylist_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  prefs jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_picks jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stylist_profiles TO authenticated;
GRANT ALL ON public.stylist_profiles TO service_role;
ALTER TABLE public.stylist_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own stylist profile" ON public.stylist_profiles
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Follows -----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.follows (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, seller_id)
);
GRANT SELECT, INSERT, DELETE ON public.follows TO authenticated;
GRANT ALL ON public.follows TO service_role;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own follows" ON public.follows
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS follows_seller_idx ON public.follows (seller_id);

-- Notifications -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'info',
  title text NOT NULL,
  body text,
  link text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own notifications read" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own notifications update" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own notifications delete" ON public.notifications
  FOR DELETE USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON public.notifications (user_id, created_at DESC);

-- Trigger: when a seller publishes a product, notify their followers ------
CREATE OR REPLACE FUNCTION public.notify_followers_on_publish()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE store text;
BEGIN
  IF NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'published') THEN
    SELECT store_name INTO store FROM public.sellers WHERE user_id = NEW.seller_id;
    INSERT INTO public.notifications (user_id, kind, title, body, link)
    SELECT f.user_id,
           'new_drop',
           COALESCE(store, 'A designer you follow') || ' just dropped a new piece',
           NEW.title,
           '/product/' || NEW.id::text
    FROM public.follows f
    WHERE f.seller_id = NEW.seller_id;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_notify_followers_on_publish ON public.products;
CREATE TRIGGER trg_notify_followers_on_publish
  AFTER INSERT OR UPDATE OF status ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.notify_followers_on_publish();
