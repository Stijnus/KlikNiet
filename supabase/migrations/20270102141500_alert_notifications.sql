-- Push notification subscriptions: extend push_tokens with validated delivery preferences.
-- Service-role only; all client writes go through the rate-limited subscribe-alerts Edge Function.

alter table public.push_tokens
  add column if not exists platform text not null default 'ios',
  add column if not exists locale text not null default 'nl',
  add column if not exists preferences jsonb not null default '{}'::jsonb,
  add column if not exists enabled boolean not null default true,
  add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'push_tokens_platform_check'
      and conrelid = 'public.push_tokens'::regclass
  ) then
    alter table public.push_tokens
      add constraint push_tokens_platform_check
      check (platform in ('ios', 'android')) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'push_tokens_locale_check'
      and conrelid = 'public.push_tokens'::regclass
  ) then
    alter table public.push_tokens
      add constraint push_tokens_locale_check
      check (locale in ('nl', 'fr', 'en', 'de')) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'push_tokens_preferences_object_check'
      and conrelid = 'public.push_tokens'::regclass
  ) then
    alter table public.push_tokens
      add constraint push_tokens_preferences_object_check
      check (jsonb_typeof(preferences) = 'object') not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'push_tokens_token_length_check'
      and conrelid = 'public.push_tokens'::regclass
  ) then
    alter table public.push_tokens
      add constraint push_tokens_token_length_check
      check (length(token) between 8 and 160) not valid;
  end if;
end $$;

alter table public.push_tokens enable row level security;

revoke all on public.push_tokens from anon, authenticated;
grant select, insert, update, delete on public.push_tokens to service_role;

drop policy if exists "Only service role can manage push_tokens" on public.push_tokens;
create policy "Only service role can manage push_tokens" on public.push_tokens
  for all
  to service_role
  using (true)
  with check (true);

create index if not exists push_tokens_enabled_updated_at_idx
  on public.push_tokens (updated_at desc)
  where enabled = true;

comment on column public.push_tokens.platform is 'Client platform: ios or android';
comment on column public.push_tokens.locale is 'Subscriber UI locale: nl, fr, en or de';
comment on column public.push_tokens.preferences is 'Alert delivery preferences: enabled, regions, topics, importance, keywords';
comment on column public.push_tokens.updated_at is 'Last subscription upsert timestamp';
