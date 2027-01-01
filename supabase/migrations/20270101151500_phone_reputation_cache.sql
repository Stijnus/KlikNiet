-- Persistent cache for phone reputation lookups (IPQualityScore / Tellows).
-- Keyed by SHA-256 hash of normalized E.164 phone numbers so raw numbers are never persisted.

create table if not exists public.phone_reputation_cache (
  phone_hash text primary key,
  provider text not null check (provider in ('ipqs', 'tellows')),
  payload jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists phone_reputation_cache_expires_at_idx
  on public.phone_reputation_cache (expires_at);

alter table public.phone_reputation_cache enable row level security;

revoke all on public.phone_reputation_cache from anon, authenticated;

drop policy if exists "Only service role can manage phone_reputation_cache" on public.phone_reputation_cache;
create policy "Only service role can manage phone_reputation_cache"
  on public.phone_reputation_cache
  for all
  to service_role
  using (true)
  with check (true);
