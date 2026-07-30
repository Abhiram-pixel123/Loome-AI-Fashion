
REVOKE ALL ON FUNCTION public.is_order_customer(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.order_has_seller_item(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_order_customer(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.order_has_seller_item(uuid, uuid) TO authenticated;
