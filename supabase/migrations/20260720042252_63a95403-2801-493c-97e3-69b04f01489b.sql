
CREATE OR REPLACE FUNCTION public.is_order_customer(_order_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.orders WHERE id = _order_id AND customer_id = _user_id)
$$;

CREATE OR REPLACE FUNCTION public.order_has_seller_item(_order_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.order_items WHERE order_id = _order_id AND seller_id = _user_id)
$$;

DROP POLICY IF EXISTS "order_items customer read" ON public.order_items;
DROP POLICY IF EXISTS "order_items customer insert" ON public.order_items;
DROP POLICY IF EXISTS "orders seller read via items" ON public.orders;
DROP POLICY IF EXISTS "orders seller update via items" ON public.orders;

CREATE POLICY "order_items customer read" ON public.order_items
  FOR SELECT USING (public.is_order_customer(order_id, auth.uid()));

CREATE POLICY "order_items customer insert" ON public.order_items
  FOR INSERT WITH CHECK (public.is_order_customer(order_id, auth.uid()));

CREATE POLICY "orders seller read via items" ON public.orders
  FOR SELECT USING (public.order_has_seller_item(id, auth.uid()));

CREATE POLICY "orders seller update via items" ON public.orders
  FOR UPDATE USING (public.order_has_seller_item(id, auth.uid()));
