# Database migrations

SQL migrations live in `migrations/`. There are no tables yet.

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
