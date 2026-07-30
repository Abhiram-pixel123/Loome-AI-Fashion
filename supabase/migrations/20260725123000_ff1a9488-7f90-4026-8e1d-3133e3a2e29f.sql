DROP POLICY IF EXISTS "seller media readable" ON storage.objects;

CREATE POLICY "seller media owner read"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'seller-media' AND (storage.foldername(name))[1] = (auth.uid())::text);

CREATE POLICY "seller media admin read"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'seller-media' AND public.has_role(auth.uid(), 'admin'));