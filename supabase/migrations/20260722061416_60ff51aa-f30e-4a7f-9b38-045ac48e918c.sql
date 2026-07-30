-- Ensure order_items.seller_id cannot be forged at insert time.
-- Tighten the customer-insert policy so seller_id MUST equal the product's real seller_id.

DROP POLICY IF EXISTS "order_items customer insert" ON public.order_items;

CREATE POLICY "order_items customer insert" ON public.order_items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND o.customer_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = order_items.product_id
        AND p.seller_id = order_items.seller_id
    )
  );

-- Belt-and-suspenders: a trigger that overwrites seller_id from the product,
-- so even service_role / admin inserts can't accidentally pass a forged seller_id.
CREATE OR REPLACE FUNCTION public.order_items_enforce_seller()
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

DROP TRIGGER IF EXISTS trg_order_items_enforce_seller ON public.order_items;
CREATE TRIGGER trg_order_items_enforce_seller
  BEFORE INSERT OR UPDATE OF product_id, seller_id ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION public.order_items_enforce_seller();