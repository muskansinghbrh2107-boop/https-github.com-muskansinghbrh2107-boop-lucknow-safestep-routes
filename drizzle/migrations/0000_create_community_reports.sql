CREATE TABLE public.community_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id text NOT NULL,
  segment_id text,
  observed_at timestamptz NOT NULL,
  description text NOT NULL CHECK (char_length(description) BETWEEN 5 AND 250),
  tags text[] NOT NULL DEFAULT '{}',
  tone text NOT NULL DEFAULT 'neutral' CHECK (tone IN ('concern','positive','neutral')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX community_reports_status_created_idx ON public.community_reports (status, created_at DESC);
CREATE INDEX community_reports_route_idx ON public.community_reports (route_id);

GRANT SELECT, INSERT ON public.community_reports TO anon, authenticated;
GRANT UPDATE (status, reviewed_at) ON public.community_reports TO anon, authenticated;
GRANT ALL ON public.community_reports TO service_role;

ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read reports" ON public.community_reports
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can submit a pending report" ON public.community_reports
  FOR INSERT TO anon, authenticated WITH CHECK (status = 'pending' AND reviewed_at IS NULL);
CREATE POLICY "Pending reports can be moderated once" ON public.community_reports
  FOR UPDATE TO anon, authenticated USING (status = 'pending') WITH CHECK (status IN ('approved','rejected'));

INSERT INTO public.community_reports (route_id, segment_id, observed_at, description, tags, tone, status, reviewed_at, created_at) VALUES
 ('npgc-metro-a','npgc-metro-a-s2','2026-12-12 18:40+05:30','Streetlights working along the main road and shops open till late near the crossing.', ARRAY['Lighting','Crowding / Activity'],'positive','approved','2026-12-13 10:05+05:30','2026-12-12 19:02+05:30'),
 ('npgc-metro-a','npgc-metro-a-s3','2026-12-09 19:15+05:30','Busy footpath near the metro gate, e-rickshaw stand active in the evening.', ARRAY['Crowding / Activity','Transport Access'],'positive','approved','2026-12-10 09:30+05:30','2026-12-09 19:40+05:30'),
 ('npgc-metro-b','npgc-metro-b-s2','2026-12-11 19:05+05:30','Two streetlights not working on the inner lane, quite dim after 7 pm.', ARRAY['Lighting'],'concern','approved','2026-12-12 11:20+05:30','2026-12-11 19:30+05:30'),
 ('npgc-sikandar-a','npgc-sikandar-a-s1','2026-12-10 17:50+05:30','Footpath recently repaired, bus stop shelter is well lit.', ARRAY['Footpath Obstruction','Lighting','Transport Access'],'positive','approved','2026-12-11 10:00+05:30','2026-12-10 18:10+05:30'),
 ('hostel-market-a','hostel-market-a-s2','2026-12-13 18:20+05:30','Open shops and auto stand near the market entrance, busy in the evening.', ARRAY['Crowding / Activity','Transport Access'],'positive','approved','2026-12-14 09:45+05:30','2026-12-13 18:45+05:30'),
 ('hostel-market-b','hostel-market-b-s1','2026-12-08 18:55+05:30','Construction material blocking the pavement, had to walk on the road.', ARRAY['Footpath Obstruction'],'concern','approved','2026-12-09 12:10+05:30','2026-12-08 19:10+05:30'),
 ('sikandar-metro-a','sikandar-metro-a-s2','2026-12-14 19:30+05:30','Main road well lit, bus stop busy with commuters.', ARRAY['Lighting','Transport Access','Crowding / Activity'],'positive','approved','2026-12-15 10:15+05:30','2026-12-14 19:50+05:30'),
 ('npgc-metro-b','npgc-metro-b-s1','2026-12-15 20:10+05:30','Overgrown bushes near the corner make it hard to see ahead, lane felt deserted.', ARRAY['Visibility','Crowding / Activity'],'concern','pending',NULL,'2026-12-15 20:25+05:30');