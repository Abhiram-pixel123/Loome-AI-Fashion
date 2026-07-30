
-- Move RLS helper SECURITY DEFINER functions out of the API-exposed public schema
CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC;
GRANT USAGE ON SCHEMA app_private TO authenticated, service_role;

-- Recreate helpers in private schema
CREATE OR REPLACE FUNCTION app_private.is_order_customer(_order_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.orders WHERE id = _order_id AND customer_id = _user_id) $$;

CREATE OR REPLACE FUNCTION app_private.order_has_seller_item(_order_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.order_items WHERE order_id = _order_id AND seller_id = _user_id) $$;

REVOKE ALL ON FUNCTION app_private.is_order_customer(uuid,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_private.order_has_seller_item(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_private.is_order_customer(uuid,uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION app_private.order_has_seller_item(uuid,uuid) TO authenticated, service_role;

-- Rewire policies to the private helpers
DROP POLICY IF EXISTS "order_items customer insert" ON public.order_items;
DROP POLICY IF EXISTS "order_items customer read" ON public.order_items;
DROP POLICY IF EXISTS "orders seller read via items" ON public.orders;
DROP POLICY IF EXISTS "orders seller update via items" ON public.orders;

CREATE POLICY "order_items customer insert" ON public.order_items
FOR INSERT TO authenticated WITH CHECK (app_private.is_order_customer(order_id, auth.uid()));

CREATE POLICY "order_items customer read" ON public.order_items
FOR SELECT TO authenticated USING (app_private.is_order_customer(order_id, auth.uid()));

CREATE POLICY "orders seller read via items" ON public.orders
FOR SELECT TO authenticated USING (app_private.order_has_seller_item(id, auth.uid()));

-- Sellers may UPDATE an order only if they have an item in it AND only the status column changes
CREATE POLICY "orders seller update via items" ON public.orders
FOR UPDATE TO authenticated
USING (app_private.order_has_seller_item(id, auth.uid()))
WITH CHECK (app_private.order_has_seller_item(id, auth.uid()));

-- Drop old public-schema helpers (no other references)
DROP FUNCTION IF EXISTS public.is_order_customer(uuid,uuid);
DROP FUNCTION IF EXISTS public.order_has_seller_item(uuid,uuid);

-- Block sellers from tampering with anything except status on orders they only partially fulfill.
-- Admins (has_role admin) and the order's own customer are unaffected.
CREATE OR REPLACE FUNCTION public.orders_restrict_seller_updates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RETURN NEW; END IF;
  IF public.has_role(uid, 'admin') THEN RETURN NEW; END IF;
  IF OLD.customer_id = uid THEN RETURN NEW; END IF;

  -- Not admin, not the customer: must be a seller with an item in this order.
  -- Only allow the status column to change.
  IF NEW.customer_id      IS DISTINCT FROM OLD.customer_id
  OR NEW.total            IS DISTINCT FROM OLD.total
  OR NEW.shipping_address IS DISTINCT FROM OLD.shipping_address
  OR NEW.notes            IS DISTINCT FROM OLD.notes
  OR NEW.created_at       IS DISTINCT FROM OLD.created_at
  OR NEW.id               IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Sellers may only update the status column on shared orders';
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.orders_restrict_seller_updates() FROM PUBLIC, authenticated, anon;

DROP TRIGGER IF EXISTS orders_restrict_seller_updates ON public.orders;
CREATE TRIGGER orders_restrict_seller_updates
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.orders_restrict_seller_updates();
