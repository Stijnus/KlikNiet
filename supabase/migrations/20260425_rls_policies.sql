-- KlikNiet beta RLS policies
-- Run this migration on the Supabase SQL editor or via supabase db push

-- ===================== alerts =====================
-- Alerts are read-only for all anonymous users (no auth required for beta)
ALTER TABLE IF EXISTS alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read alerts" ON alerts;
CREATE POLICY "Anyone can read alerts" ON alerts
  FOR SELECT
  TO anon
  USING (true);

DROP POLICY IF EXISTS "Only service role can modify alerts" ON alerts;
CREATE POLICY "Only service role can modify alerts" ON alerts
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ===================== config =====================
ALTER TABLE IF EXISTS config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read config" ON config;
CREATE POLICY "Anyone can read config" ON config
  FOR SELECT
  TO anon
  USING (true);

DROP POLICY IF EXISTS "Only service role can modify config" ON config;
CREATE POLICY "Only service role can modify config" ON config
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ===================== reports =====================
-- Anonymous insert-only for phishing reports
ALTER TABLE IF EXISTS reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can submit reports" ON reports;
CREATE POLICY "Anyone can submit reports" ON reports
  FOR INSERT
  TO anon
  WITH CHECK (true);

DROP POLICY IF EXISTS "Only service role can read reports" ON reports;
CREATE POLICY "Only service role can read reports" ON reports
  FOR SELECT
  TO service_role
  USING (true);

-- ===================== push_tokens =====================
-- Tightly controlled: insert via service_role only (the edge function)
ALTER TABLE IF EXISTS push_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Only service role can manage push_tokens" ON push_tokens;
CREATE POLICY "Only service role can manage push_tokens" ON push_tokens
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ===================== analytics =====================
-- Tightly controlled: insert via service_role only (the edge function)
ALTER TABLE IF EXISTS analytics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Only service role can insert analytics" ON analytics;
CREATE POLICY "Only service role can insert analytics" ON analytics
  FOR INSERT
  TO service_role
  WITH CHECK (true);

DROP POLICY IF EXISTS "Only service role can read analytics" ON analytics;
CREATE POLICY "Only service role can read analytics" ON analytics
  FOR SELECT
  TO service_role
  USING (true);
