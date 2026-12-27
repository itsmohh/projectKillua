-- Mistakes visitors report on /report. No names, emails or other personal
-- fields (see the safety and privacy rules in CLAUDE.md).
create table public.error_reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  -- Null when the report isn't about one program.
  program_slug text
    check (char_length(program_slug) <= 200 and program_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  page_url text
    check (char_length(page_url) <= 500 and page_url ~ '^https://'),
  message text not null
    check (char_length(message) <= 2000 and btrim(message, E' \t\r\n') <> ''),
  status text not null default 'new'
    check (status in ('new', 'reviewed', 'fixed'))
);

alter table public.error_reports enable row level security;

-- Supabase can give these roles every permission on new tables. Visitors only
-- need to add a report: they can't read, change or delete one, or set its
-- status or date.
revoke all on table public.error_reports from anon, authenticated;
grant insert (program_slug, page_url, message) on table public.error_reports to anon;

create policy "Anyone can send a report"
  on public.error_reports
  for insert
  to anon
  with check (status = 'new');
