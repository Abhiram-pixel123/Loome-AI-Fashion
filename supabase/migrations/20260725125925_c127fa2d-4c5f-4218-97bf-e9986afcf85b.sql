CREATE TABLE public.product_passports (
  product_id uuid PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  fabric_origin text,
  fabric_composition text,
  mill text,
  made_in text,
  technique text,
  production_days integer,
  care_instructions text,
  sustainability_notes text,
  eco_score integer,
  authenticity_code text NOT NULL DEFAULT upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 12)),
  repair_history jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX product_passports_authenticity_code_key ON public.product_passports (authenticity_code);

GRANT SELECT ON public.product_passports TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_passports TO authenticated;
GRANT ALL ON public.product_passports TO service_role;

ALTER TABLE public.product_passports ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION app_private.product_is_published(_product_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.products p WHERE p.id = _product_id AND p.status = 'published');
$$;

CREATE OR REPLACE FUNCTION app_private.product_owner(_product_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.seller_id FROM public.products p WHERE p.id = _product_id;
$$;

REVOKE EXECUTE ON FUNCTION app_private.product_is_published(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION app_private.product_owner(uuid) FROM PUBLIC, anon, authenticated;

CREATE POLICY "passport public read for published products"
ON public.product_passports FOR SELECT TO anon, authenticated
USING (app_private.product_is_published(product_id));

CREATE POLICY "passport seller manage own"
ON public.product_passports FOR ALL TO authenticated
USING (app_private.product_owner(product_id) = auth.uid())
WITH CHECK (app_private.product_owner(product_id) = auth.uid());

CREATE POLICY "passport admin manage"
ON public.product_passports FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER product_passports_updated_at
BEFORE UPDATE ON public.product_passports
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();