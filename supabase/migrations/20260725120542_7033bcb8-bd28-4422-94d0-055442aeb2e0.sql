CREATE POLICY "seller media owner write" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'seller-media' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "seller media owner update" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'seller-media' AND (storage.foldername(name))[1] = auth.uid()::text)
WITH CHECK (bucket_id = 'seller-media' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "seller media owner delete" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'seller-media' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "seller media readable" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'seller-media');