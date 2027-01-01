drop index if exists public.alerts_source_url_unique_idx;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'alerts_source_url_key'
      and conrelid = 'public.alerts'::regclass
  ) then
    alter table public.alerts
      add constraint alerts_source_url_key unique (source_url);
  end if;
end $$;
