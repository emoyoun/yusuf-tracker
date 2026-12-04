-- Accounts, child profiles, and sharing (phase B).
--
-- Enables RLS and removes single-child compatibility defaults.
-- Keeps pending_child_claims until mohamad.yonos@gmail.com has signed up
-- and claimed Yusuf (see phase C).

-- Every row must now name its child explicitly.
alter table public.daily_logs alter column child_id drop default;
alter table public.daily_log_outbursts alter column child_id drop default;
alter table public.medication_dose_changes alter column child_id drop default;
alter table public.checklists alter column child_id drop default;
alter table public.training_plans alter column child_id drop default;
alter table public.ai_insights alter column child_id drop default;

-- Uniqueness is per child now (the per-child indexes were added in phase A).
drop index if exists public.daily_logs_log_date_unique_idx;
alter table public.checklists drop constraint if exists checklists_name_key;
alter table public.checklists drop constraint if exists checklists_slug_key;
alter table public.training_plans drop constraint if exists training_plans_name_key;

-- Remove the open policies from the single-user era.
drop policy if exists "Public app can manage training plans" on public.training_plans;
drop policy if exists "Public app can manage training plan items" on public.training_plan_items;
drop policy if exists "Public app can manage training progress" on public.training_plan_progress;
drop policy if exists "Public app can read ai insights" on public.ai_insights;

-- Turn RLS on everywhere. The legacy daily_training_* tables get no policies,
-- so they become unreachable from the browser.
alter table public.daily_logs enable row level security;
alter table public.daily_log_outbursts enable row level security;
alter table public.medication_dose_changes enable row level security;
alter table public.checklists enable row level security;
alter table public.checklist_items enable row level security;
alter table public.training_plans enable row level security;
alter table public.training_plan_items enable row level security;
alter table public.training_plan_progress enable row level security;
alter table public.ai_insights enable row level security;
alter table public.daily_training_items enable row level security;
alter table public.daily_training_item_logs enable row level security;
