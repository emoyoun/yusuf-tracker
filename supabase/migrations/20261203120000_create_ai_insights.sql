create table if not exists public.ai_insights (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  date_range_start date not null,
  date_range_end date not null,
  analysis_summary text not null,
  insights jsonb not null default '[]'::jsonb,
  model text,
  trigger_source text not null default 'manual'
    check (trigger_source in ('manual', 'cron')),
  constraint ai_insights_insights_is_array check (jsonb_typeof(insights) = 'array'),
  constraint ai_insights_date_range_valid check (date_range_start <= date_range_end)
);

create index if not exists ai_insights_created_at_idx
  on public.ai_insights (created_at desc);

-- The dashboard reads with the anon key; only the server (service role, which
-- bypasses RLS) may write. No insert/update/delete policies on purpose.
alter table public.ai_insights enable row level security;

drop policy if exists "Public app can read ai insights" on public.ai_insights;
create policy "Public app can read ai insights"
  on public.ai_insights
  for select
  to anon, authenticated
  using (true);
