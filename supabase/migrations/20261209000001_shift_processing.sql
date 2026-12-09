-- Phase 2: what the Shift and Sales agents write back.

-- Shift: the voice transcript, processing state and the Sales Agent's notes.
alter table shifts add column transcript text;
alter table shifts add column voice_mime text;
alter table shifts add column error text;
alter table shifts add column processed_at timestamptz;
alter table shifts add column sales_insights jsonb;
alter table shifts drop constraint shifts_status_check;
alter table shifts add constraint shifts_status_check
  check (status in ('received', 'processing', 'parsed', 'needs_review', 'failed'));

-- Shift items: the extra fields the Shift Agent returns.
alter table shift_items add column mentioned_name text;
alter table shift_items add column quantity_meaning text check (quantity_meaning in ('remaining', 'requested', 'count'));
alter table shift_items add column stock_level text check (stock_level in ('out', 'low'));
alter table shift_items add column summary_he text;
alter table shift_items add column review_reasons text[] not null default '{}';
alter table shift_items drop column review_reason;

-- Sales rows that came from a POS file, so a re-run replaces them instead of doubling.
create index sales_restaurant_date on sales (restaurant_id, sale_date);
create index shift_items_shift on shift_items (shift_id);
