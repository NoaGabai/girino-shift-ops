-- Shift Ops: core tables. Every row belongs to one restaurant, and
-- row-level security (RLS) lets signed-in staff see only their restaurant.

create extension if not exists pgcrypto;

create table restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  language text not null default 'he',
  -- Which POS export column holds what, e.g. {"date":"תאריך","shift":"משמרת","item":"שם פריט","qty":"כמות","amount":"סכום"}
  pos_columns jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table staff (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  email text not null,
  name text not null,
  role text not null check (role in ('owner', 'manager')),
  created_at timestamptz not null default now(),
  unique (restaurant_id, email)
);

create table menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  code text not null,               -- e.g. D001, from the uploaded list
  category text,
  name_he text not null,
  full_menu_name text,
  pieces int,
  price_ils numeric,
  price_varies boolean not null default false,
  pos_name text,
  aliases text[] not null default '{}',
  active boolean not null default true,
  unique (restaurant_id, code)
);

create table suppliers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  code text not null,
  name text not null,
  min_order_ils numeric,
  delivery_days text,               -- Hebrew day letters, e.g. "א,ג,ה" or "א-ה"
  order_cutoff text,
  email text,
  phone text,
  unique (restaurant_id, code)
);

create table catalog_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  code text not null,
  name_he text not null,
  aliases text[] not null default '{}',
  unit text not null,
  usual_order_qty numeric,
  supplier_id uuid references suppliers(id) on delete set null,
  active boolean not null default true,
  unique (restaurant_id, code)
);

create table shifts (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  shift_date date not null,
  shift text not null check (shift in ('lunch', 'dinner')),
  manager_id uuid references staff(id),
  summary_text text,                -- what the manager typed, or the transcript
  voice_path text,                  -- file in storage
  pos_path text,                    -- file in storage
  status text not null default 'received' check (status in ('received', 'parsed', 'needs_review')),
  shift_context_he text,
  created_at timestamptz not null default now()
);

create table shift_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  shift_id uuid not null references shifts(id) on delete cascade,
  type text not null check (type in ('stock_alert', 'returned_dish', 'change_request', 'compliment', 'incident', 'other')),
  menu_item_id uuid references menu_items(id),
  catalog_item_id uuid references catalog_items(id),
  quantity numeric,
  unit text,
  quote text not null,              -- the manager's original words
  confidence numeric,
  needs_review boolean not null default false,
  review_reason text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create table sales (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  shift_id uuid references shifts(id) on delete set null,
  sale_date date not null,
  shift text check (shift in ('lunch', 'dinner')),
  pos_item_name text not null,      -- as written in the POS file
  menu_item_id uuid references menu_items(id),
  quantity numeric not null,
  amount_ils numeric,
  unmatched boolean not null default false,
  created_at timestamptz not null default now()
);

create table status_reports (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  report_date date not null,
  body jsonb not null,              -- sections with links to source rows
  created_at timestamptz not null default now()
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  supplier_id uuid not null references suppliers(id),
  lines jsonb not null,             -- [{catalog_item_id, name, qty, unit, source_item_ids}]
  delivery_date date,
  message_text text,
  flags jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'needs_owner_check', 'approved', 'sent', 'rejected')),
  owner_lines jsonb,                -- what the owner changed, to measure draft vs final
  approved_by uuid references staff(id),
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

create table error_log (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  kind text not null,               -- wrong_parse, rejected_draft, ...
  ref_table text,
  ref_id uuid,
  cause text,
  created_at timestamptz not null default now()
);

-- Privacy: which restaurants can the signed-in person see?
create or replace function my_restaurant_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select restaurant_id from staff where user_id = auth.uid()
$$;

create or replace function is_owner(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where user_id = auth.uid() and restaurant_id = rid and role = 'owner')
$$;

do $$
declare t text;
begin
  foreach t in array array['staff','menu_items','suppliers','catalog_items','shifts','shift_items','sales','status_reports','orders','error_log'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "staff read own restaurant" on %I for select using (restaurant_id in (select my_restaurant_ids()))', t);
  end loop;
end $$;

alter table restaurants enable row level security;
create policy "staff read own restaurant" on restaurants for select using (id in (select my_restaurant_ids()));
create policy "owner updates restaurant" on restaurants for update using (is_owner(id));

-- Managers close shifts; owners manage setup and orders. AI results are written by the server with the service key, which bypasses RLS.
create policy "staff add shifts" on shifts for insert with check (restaurant_id in (select my_restaurant_ids()));
create policy "owner edits orders" on orders for update using (is_owner(restaurant_id));
do $$
declare t text;
begin
  foreach t in array array['menu_items','suppliers','catalog_items','staff'] loop
    execute format('create policy "owner manages %1$s" on %1$I for all using (is_owner(restaurant_id)) with check (is_owner(restaurant_id))', t);
  end loop;
end $$;

-- Link a person to their staff row the first time they sign in with that email.
create or replace function link_staff_on_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update staff set user_id = new.id where lower(email) = lower(new.email) and user_id is null;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function link_staff_on_signup();

-- Private file storage for voice notes and POS files.
insert into storage.buckets (id, name, public) values ('shift-files', 'shift-files', false)
  on conflict (id) do nothing;
create policy "staff upload shift files" on storage.objects for insert
  with check (bucket_id = 'shift-files' and (storage.foldername(name))[1]::uuid in (select my_restaurant_ids()));
create policy "staff read shift files" on storage.objects for select
  using (bucket_id = 'shift-files' and (storage.foldername(name))[1]::uuid in (select my_restaurant_ids()));

-- And the other way round: when a staff row is added for someone who already has an account.
create or replace function link_staff_on_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is null then
    select id into new.user_id from auth.users where lower(email) = lower(new.email) limit 1;
  end if;
  return new;
end $$;
create trigger staff_link_user before insert on staff
  for each row execute function link_staff_on_insert();
