# Database migrations

SQL migrations live in `migrations/`.

| Table | What it holds | What visitors can do |
| --- | --- | --- |
| `error_reports` | Mistakes sent from `/report`: the message, the program, the time and a status. No personal fields | Add a report. They can't read, change or delete any |
| `apply_clicks` | One row for each "How to apply" click: the program, its type and the date. No time of day, and nothing about the visitor | Add a click. They can't read, change or delete any |

## Reading reports

In the Supabase dashboard, open **Table Editor** → **error_reports**. Treat each message as a tip, not a fact: check it against the official source first. When you're done, change `status` to `reviewed` or `fixed`. To have a program checked again, add it to `data/state/force-check.json`. If someone typed personal details in a message, delete that row.

## Counting "How to apply" clicks

In the Supabase dashboard, open **SQL Editor**, paste this in and click **Run**. It shows clicks by type of program for each week, newest first. Weeks start on Monday.

```sql
select
  date_trunc('week', clicked_on)::date as week_starting,
  program_type,
  count(*) as clicks
from apply_clicks
group by week_starting, program_type
order by week_starting desc, clicks desc;
```

To see single programs instead, change `program_type` to `program_slug` in both places.

These are clicks, not people: someone who clicks twice counts twice.

## New migrations

Create a migration with:

```bash
npx supabase migration new <name>
```

## Rule: every table has Row Level Security

Turn RLS on in the same migration that creates the table:

```sql
create table public.example (
  id bigint generated always as identity primary key
);

alter table public.example enable row level security;
```

With RLS on and no policies, the publishable key can't read or write any rows.
Add policies for exactly the access the app needs.
