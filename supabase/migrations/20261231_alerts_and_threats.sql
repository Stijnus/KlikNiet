-- Phase 1 & Phase 3: alert categories, deduplication, community threat indicators, and 90-day report retention

alter table public.alerts
  add column if not exists category text not null default 'phishing';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'alerts_category_check'
      and conrelid = 'public.alerts'::regclass
  ) then
    alter table public.alerts
      add constraint alerts_category_check
      check (category in ('phishing', 'data_breach', 'banking', 'delivery', 'outage', 'other'));
  end if;
end $$;

create unique index if not exists alerts_source_url_unique_idx
  on public.alerts (source_url)
  where source_url is not null;

create table if not exists public.threat_indicators (
  id bigint generated always as identity primary key,
  url text not null unique,
  hostname text not null,
  source text not null,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

create index if not exists threat_indicators_hostname_idx
  on public.threat_indicators (hostname);

create index if not exists threat_indicators_last_seen_idx
  on public.threat_indicators (last_seen);

alter table public.threat_indicators enable row level security;

revoke all on public.threat_indicators from anon, authenticated;

drop policy if exists "Only service role can manage threat_indicators" on public.threat_indicators;
create policy "Only service role can manage threat_indicators"
  on public.threat_indicators
  for all
  to service_role
  using (true)
  with check (true);

create extension if not exists pg_cron with schema extensions;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid)
    from cron.job
    where jobname = 'cleanup-old-reports';

    perform cron.schedule(
      'cleanup-old-reports',
      '15 3 * * *',
      $job$delete from public.reports where created_at < now() - interval '90 days';$job$
    );
  end if;
end $$;
