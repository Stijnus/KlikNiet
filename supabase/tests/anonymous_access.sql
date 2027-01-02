-- Run against a migrated staging database. All fixtures are rolled back.
begin;
insert into public.alerts(id, title, summary, risk, published)
values ('00000000-0000-0000-0000-000000000001', 'Audit draft', 'Private', 'caution', false),
       ('00000000-0000-0000-0000-000000000002', 'Audit published', 'Public', 'caution', true);
set local role anon;
do $$
begin
  if (select count(*) from public.alerts where id in ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002')) <> 1 then
    raise exception 'Anonymous news reads must exclude drafts';
  end if;
  begin
    perform 1 from public.reports;
    raise exception 'Anonymous report reads must be denied';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.reports(scan_kind, risk_level, headline, summary, reasons, input_raw)
    values ('link', 'caution', 'Test', 'Test', '[]', 'https://example.com');
    raise exception 'Anonymous report inserts must be denied';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
