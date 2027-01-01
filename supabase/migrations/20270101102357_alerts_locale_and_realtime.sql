-- Add locale column for multi-language alert feeds, enable Supabase Realtime, and tighten sync cadence.

alter table public.alerts
  add column if not exists locale text not null default 'nl';

update public.alerts set locale = 'fr' where country = 'LU' and source = 'BEE SECURE';
update public.alerts set locale = 'en' where country = 'LU' and source = 'GOVCERT.LU';

create index if not exists alerts_published_country_locale_created_at_idx
  on public.alerts (country, locale, created_at desc)
  where published = true;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'alerts'
     ) then
    alter publication supabase_realtime add table public.alerts;
  end if;
end $$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.alter_job(jobid, schedule := '*/15 * * * *')
    from cron.job
    where jobname = 'sync-alerts-periodic';
  end if;
end $$;
