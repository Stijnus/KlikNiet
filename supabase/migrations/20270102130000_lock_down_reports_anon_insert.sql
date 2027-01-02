-- Route report submissions exclusively through the rate-limited submit-report Edge Function (service_role).
alter table public.reports enable row level security;

drop policy if exists "Anyone can submit reports" on public.reports;
drop policy if exists "Only service role can insert reports" on public.reports;
create policy "Only service role can insert reports" on public.reports
  for insert
  to service_role
  with check (true);

revoke all on public.reports from anon, authenticated;

alter table public.reports drop constraint if exists reports_input_raw_check;
alter table public.reports add constraint reports_input_raw_check check (length(input_raw) <= 10000) not valid;
alter table public.reports drop constraint if exists reports_headline_len_check;
alter table public.reports add constraint reports_headline_len_check check (length(headline) <= 300) not valid;
alter table public.reports drop constraint if exists reports_summary_len_check;
alter table public.reports add constraint reports_summary_len_check check (length(summary) <= 1000) not valid;

create index if not exists reports_created_at_idx on public.reports (created_at desc);
