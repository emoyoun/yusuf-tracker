-- Baseline of the schema as it existed before multi-user support.
-- Captured from the live project; every statement is idempotent so it is safe
-- to run against a database that already has these objects.

create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  log_date date not null default (timezone('America/Toronto', now()))::date,
  sleep_quality integer,
  morning_mood text,
  morning_had_outburst boolean not null default false,
  morning_outburst_minutes integer,
  morning_outburst_time time with time zone,
  morning_outburst_trigger text,
  morning_appetite text,
  morning_meds jsonb,
  morning_doses jsonb,
  evening_mood text,
  evening_had_outburst boolean not null default false,
  evening_outburst_minutes integer,
  evening_outburst_time time with time zone,
  evening_outburst_trigger text,
  evening_appetite text,
  evening_meds jsonb,
  evening_doses jsonb,
  notes text
);
create unique index if not exists daily_logs_log_date_unique_idx on public.daily_logs (log_date);

create table if not exists public.daily_log_outbursts (
  id uuid primary key default gen_random_uuid(),
  log_date date not null,
  period text not null,
  occurrence_order integer not null default 0,
  outburst_time time with time zone,
  outburst_minutes integer,
  outburst_trigger text,
  created_at timestamptz not null default now()
);
create index if not exists daily_log_outbursts_log_date_idx
  on public.daily_log_outbursts (log_date, period, occurrence_order);

create table if not exists public.medication_dose_changes (
  id uuid primary key default gen_random_uuid(),
  med_key text not null,
  time_of_day text not null,
  dose_value numeric,
  dose_unit text,
  is_active boolean not null default true,
  effective_date date not null,
  changed_at timestamptz not null default now(),
  notes text
);
create index if not exists medication_dose_changes_lookup_idx
  on public.medication_dose_changes (med_key, time_of_day, effective_date desc, changed_at desc);

create table if not exists public.checklists (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  checklist_id uuid not null references public.checklists (id) on delete cascade,
  label text not null,
  is_done boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists checklist_items_checklist_id_idx on public.checklist_items (checklist_id);
create index if not exists checklist_items_sort_order_idx
  on public.checklist_items (checklist_id, sort_order, created_at);
create unique index if not exists checklist_items_unique_label_per_checklist_idx
  on public.checklist_items (checklist_id, lower(label));

create table if not exists public.training_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  source_filename text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.training_plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.training_plans (id) on delete cascade,
  section text not null default 'General',
  title text not null,
  instructions text,
  log_prompt text not null default 'Yes/No',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (plan_id, sort_order)
);
create index if not exists training_plan_items_plan_id_idx on public.training_plan_items (plan_id);

create table if not exists public.training_plan_progress (
  id uuid primary key default gen_random_uuid(),
  training_item_id uuid not null references public.training_plan_items (id) on delete cascade,
  log_date date not null default (timezone('America/Toronto', now()))::date,
  is_done boolean not null default false,
  log_value text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (log_date, training_item_id)
);
create index if not exists training_plan_progress_date_idx on public.training_plan_progress (log_date);
create index if not exists training_plan_progress_item_idx on public.training_plan_progress (training_item_id);

-- Legacy single-list training tracker, no longer used by the app.
create table if not exists public.daily_training_items (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists daily_training_items_label_unique_idx
  on public.daily_training_items (lower(label));
create index if not exists daily_training_items_sort_order_idx
  on public.daily_training_items (sort_order, created_at);

create table if not exists public.daily_training_item_logs (
  id uuid primary key default gen_random_uuid(),
  training_item_id uuid not null references public.daily_training_items (id) on delete cascade,
  log_date date not null default (timezone('America/Toronto', now()))::date,
  is_done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (log_date, training_item_id)
);
create index if not exists daily_training_item_logs_log_date_idx
  on public.daily_training_item_logs (log_date);

alter table public.training_plans enable row level security;
alter table public.training_plan_items enable row level security;
alter table public.training_plan_progress enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where policyname = 'Public app can manage training plans') then
    create policy "Public app can manage training plans" on public.training_plans
      for all to anon, authenticated using (true) with check (true);
  end if;
  if not exists (select 1 from pg_policies where policyname = 'Public app can manage training plan items') then
    create policy "Public app can manage training plan items" on public.training_plan_items
      for all to anon, authenticated using (true) with check (true);
  end if;
  if not exists (select 1 from pg_policies where policyname = 'Public app can manage training progress') then
    create policy "Public app can manage training progress" on public.training_plan_progress
      for all to anon, authenticated using (true) with check (true);
  end if;
end $$;
