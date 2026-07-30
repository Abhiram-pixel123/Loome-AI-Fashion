-- Move enforcement function to app_private and revoke execute from public roles.
DROP TRIGGER IF EXISTS trg_order_items_enforce_seller ON public.order_items;
DROP FUNCTION IF EXISTS public.order_items_enforce_seller();

CREATE SCHEMA IF NOT EXISTS app_private;

CREATE OR REPLACE FUNCTION app_private.order_items_enforce_seller()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  real_seller uuid;
BEGIN
  SELECT seller_id INTO real_seller FROM public.products WHERE id = NEW.product_id;
  IF real_seller IS NULL THEN
    RAISE EXCEPTION 'Product % does not exist', NEW.product_id;
  END IF;
  NEW.seller_id := real_seller;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION app_private.order_items_enforce_seller() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_order_items_enforce_seller
  BEFORE INSERT OR UPDATE OF product_id, seller_id ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION app_private.order_items_enforce_seller();