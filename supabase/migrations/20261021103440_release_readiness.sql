-- Additive compatibility changes for existing environments. Never overwrite news or config.
alter table public.alerts add column if not exists country text not null default 'BE';
alter table public.alerts add column if not exists source_url text;
create index if not exists alerts_published_country_created_at_idx
  on public.alerts (country, created_at desc) where published = true;

alter table public.alerts enable row level security;
drop policy if exists "Anyone can read alerts" on public.alerts;
create policy "Anyone can read alerts" on public.alerts
  for select to anon using (published = true);
grant select on public.alerts, public.config to anon;
revoke all on public.reports from anon;
grant insert on public.reports to anon;
