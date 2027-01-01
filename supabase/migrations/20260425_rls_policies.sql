-- Baseline for fresh environments. Existing deployments keep their data and schema.
create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  title text not null, summary text not null, tag text,
  risk text not null check (risk in ('low', 'caution', 'suspicious', 'high_risk')),
  source text, source_url text, country text not null default 'BE',
  created_at timestamptz not null default now(), published boolean not null default false
);
create table if not exists public.config (
  key text primary key, value jsonb not null
);
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  scan_kind text not null check (scan_kind in ('link', 'phone', 'message', 'qr', 'screenshot', 'email-header')),
  risk_level text not null check (risk_level in ('low', 'caution', 'suspicious', 'high_risk')),
  headline text not null, summary text not null, reasons jsonb not null,
  input_raw text not null check (length(input_raw) <= 50000),
  created_at timestamptz not null default now()
);
create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(), token text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.analytics (
  id uuid primary key default gen_random_uuid(), install_id text not null,
  app_version text not null, timestamp timestamptz not null default now(),
  event text not null, kind text, risk text, provider text, error text
);

-- KlikNiet beta RLS policies
-- Run this migration on the Supabase SQL editor or via supabase db push

-- ===================== alerts =====================
-- Alerts are read-only for all anonymous users (no auth required for beta)
ALTER TABLE IF EXISTS alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read alerts" ON alerts;
CREATE POLICY "Anyone can read alerts" ON alerts
  FOR SELECT
  TO anon
  USING (published = true);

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
