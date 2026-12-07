# Database (Supabase)

- `migrations/20261207000001_init.sql`: all tables, privacy rules (RLS: each restaurant sees only its own rows), sign-in linking, and the private `shift-files` storage bucket.
- `seed.sql`: Girino's menu (real) and the generic suppliers and raw materials. Built from `seed/*.csv` by `python3 scripts/build_seed.py`. Safe to run more than once.

## Setting up a new Supabase project

1. Run the migrations in order, then `seed.sql` (SQL Editor, or the Supabase connector).
2. Add the owner to the staff list:
   `insert into staff (restaurant_id, email, name, role) values ('00000000-0000-4000-8000-000000000001', '<owner email>', '<name>', 'owner');`
3. Authentication → Sign In / Providers → Email: turn **off** "Confirm email" (sign-in is email + password; no emails are sent, so no custom SMTP is needed). Access still requires a staff row.
4. Authentication → URL Configuration: set Site URL to the Vercel address.
5. In Vercel → Settings → Environment Variables, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase → Project Settings → API), then redeploy.

Tested on Dec 7, 2026 against local PostgreSQL 16 with stand-ins for Supabase's `auth` and `storage` schemas: migration and seed apply cleanly (twice), an owner sees 109 dishes of their restaurant and none of another, a manager can add a shift, a stranger sees nothing and cannot add a shift.
