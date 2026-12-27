-- One row for each "How to apply" click. It holds nothing about the visitor and
-- no time of day, so there's no id or created_at column on purpose.
create table public.apply_clicks (
  program_slug text not null
    check (char_length(program_slug) <= 200 and program_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  -- The categories in lib/data/schema.ts, or 'unknown'.
  program_type text not null
    check (program_type ~ '^[a-z]+(_[a-z]+)*$' and char_length(program_type) <= 50),
  -- The day in New Jersey.
  clicked_on date not null default (now() at time zone 'America/New_York')::date
);

alter table public.apply_clicks enable row level security;

-- The site can only add a click. It can't read, change or delete any, or choose
-- the date.
revoke all on table public.apply_clicks from anon, authenticated;
grant insert (program_slug, program_type) on table public.apply_clicks to anon;

create policy "Anyone can add an apply click"
  on public.apply_clicks
  for insert
  to anon
  with check (true);
