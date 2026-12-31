-- Phase 3: Forward-to-Scan anonymous results table (raw messages are never persisted)

create table if not exists public.forwarded_scans (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null,
  channel text not null check (channel in ('email', 'whatsapp')),
  risk text not null check (risk in ('low', 'caution', 'suspicious', 'high_risk')),
  result jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index if not exists forwarded_scans_token_hash_created_idx
  on public.forwarded_scans (token_hash, created_at desc);

create index if not exists forwarded_scans_expires_at_idx
  on public.forwarded_scans (expires_at);

alter table public.forwarded_scans enable row level security;

revoke all on public.forwarded_scans from anon, authenticated;

drop policy if exists "Only service role can manage forwarded_scans" on public.forwarded_scans;
create policy "Only service role can manage forwarded_scans"
  on public.forwarded_scans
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
    where jobname = 'cleanup-expired-forwarded-scans';

    perform cron.schedule(
      'cleanup-expired-forwarded-scans',
      '0 * * * *',
      $job$delete from public.forwarded_scans where expires_at < now();$job$
    );
  end if;
end $$;
