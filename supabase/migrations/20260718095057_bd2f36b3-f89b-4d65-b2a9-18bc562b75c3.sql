
DROP POLICY IF EXISTS "profiles authenticated read" ON public.profiles;
CREATE POLICY "profiles self read" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "sellers authenticated read" ON public.sellers;
CREATE POLICY "sellers self read" ON public.sellers FOR SELECT TO authenticated USING (auth.uid() = user_id);
