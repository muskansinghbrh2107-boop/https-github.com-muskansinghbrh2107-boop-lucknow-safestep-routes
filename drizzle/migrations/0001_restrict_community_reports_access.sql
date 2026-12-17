DROP POLICY "Anyone can read reports" ON public.community_reports;
CREATE POLICY "Anyone can read approved reports" ON public.community_reports
  FOR SELECT TO anon, authenticated USING (status = 'approved');

DROP POLICY "Pending reports can be moderated once" ON public.community_reports;
REVOKE UPDATE ON public.community_reports FROM anon, authenticated;