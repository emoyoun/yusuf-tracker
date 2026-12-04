-- Accounts, child profiles, and sharing (phase A).
--
-- Everything here is compatible with the previously deployed single-child app:
-- child_id columns get a temporary default pointing at the "Yusuf" child, the
-- old global unique indexes stay, and RLS is not yet enabled on the existing
-- tables. Phase B (separate migration) removes the compatibility pieces and
-- turns RLS on once the new app is deployed.

-- ---------------------------------------------------------------------------
-- New tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now()
);

create table public.children (
  id uuid primary key default gen_random_uuid(),
  nickname text not null check (char_length(btrim(nickname)) between 1 and 30),
  avatar text check (avatar is null or char_length(avatar) <= 16),
  ai_insights_enabled boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.child_members (
  child_id uuid not null references public.children (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'caregiver', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (child_id, user_id)
);
create index child_members_user_idx on public.child_members (user_id);

create table public.child_invites (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children (id) on delete cascade,
  role text not null check (role in ('owner', 'caregiver', 'viewer')),
  token_hash text not null unique,
  expires_at timestamptz not null default now() + interval '7 days',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz
);
create index child_invites_child_idx on public.child_invites (child_id);

create table public.child_medications (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children (id) on delete cascade,
  key text not null check (key ~ '^[a-z0-9_]{1,40}$'),
  label text not null check (char_length(btrim(label)) between 1 and 40),
  default_unit text not null default 'mg' check (char_length(btrim(default_unit)) between 1 and 16),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (child_id, key)
);

create table public.child_triggers (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 40 and label = btrim(label)),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index child_triggers_label_unique_idx on public.child_triggers (child_id, lower(label));

-- One-time claim so the first sign-up with this email owns the migrated data.
-- Dropped in phase B.
create table public.pending_child_claims (
  email text primary key,
  child_id uuid not null references public.children (id) on delete cascade,
  role text not null check (role in ('owner', 'caregiver', 'viewer'))
);

alter table public.daily_logs add column child_id uuid references public.children (id) on delete cascade;
alter table public.daily_log_outbursts add column child_id uuid references public.children (id) on delete cascade;
alter table public.medication_dose_changes add column child_id uuid references public.children (id) on delete cascade;
alter table public.checklists add column child_id uuid references public.children (id) on delete cascade;
alter table public.training_plans add column child_id uuid references public.children (id) on delete cascade;
alter table public.ai_insights add column child_id uuid references public.children (id) on delete cascade;

-- ---------------------------------------------------------------------------
-- Membership helpers (security definer so policies can call them without
-- recursing through child_members' own RLS)
-- ---------------------------------------------------------------------------

create function public.is_child_member(p_child_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.child_members
    where child_id = p_child_id and user_id = (select auth.uid())
  );
$$;

create function public.has_child_role(p_child_id uuid, p_roles text[])
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.child_members
    where child_id = p_child_id and user_id = (select auth.uid()) and role = any (p_roles)
  );
$$;

create function public.shares_child_with(p_user_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.child_members mine
    join public.child_members theirs on theirs.child_id = mine.child_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = p_user_id
  );
$$;

create function public.checklist_child_id(p_checklist_id uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select child_id from public.checklists where id = p_checklist_id;
$$;

create function public.training_plan_child_id(p_plan_id uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select child_id from public.training_plans where id = p_plan_id;
$$;

create function public.training_item_child_id(p_item_id uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select p.child_id
  from public.training_plan_items i
  join public.training_plans p on p.id = i.plan_id
  where i.id = p_item_id;
$$;

-- ---------------------------------------------------------------------------
-- Seed the existing child and attach all current data to it
-- ---------------------------------------------------------------------------

create function public.seed_default_triggers(p_child_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.child_triggers (child_id, label, color, sort_order)
  values
    (p_child_id, 'Brother', '#3b82f6', 0),
    (p_child_id, 'TV', '#22c55e', 1),
    (p_child_id, 'iPad', '#8b5cf6', 2),
    (p_child_id, 'Hunger', '#f97316', 3),
    (p_child_id, 'Fatigue', '#64748b', 4),
    (p_child_id, 'Sensory overload', '#ec4899', 5),
    (p_child_id, 'Communication', '#f59e0b', 6),
    (p_child_id, 'Atomoxetine', '#14b8a6', 7),
    (p_child_id, 'No Clue', '#a3a3a3', 8)
  on conflict do nothing;
$$;

do $$
declare
  v_child uuid;
  v_table text;
begin
  insert into public.children (nickname, ai_insights_enabled)
  values ('Yusuf', true)
  returning id into v_child;

  perform public.seed_default_triggers(v_child);

  insert into public.child_medications (child_id, key, label, default_unit, sort_order)
  values
    (v_child, 'b12', 'B12', 'mcg', 0),
    (v_child, 'nac', 'NAC', 'mg', 1),
    (v_child, 'atomoxetine', 'Atomoxetine', 'mg', 2),
    (v_child, 'intuniv', 'Intuniv', 'mg', 3),
    (v_child, 'vyvanse', 'Vyvanse', 'mg', 4),
    (v_child, 'leucovorin', 'Leucovorin', 'mg', 5),
    (v_child, 'speakd_omega3', 'Speak+D Omega-3', 'ml', 6),
    (v_child, 'nutrasea_omega3', 'NutraSea Omega-3', 'ml', 7),
    (v_child, 'magnesium', 'Magnesium', 'mg', 8),
    (v_child, 'allkidz_probiotic', 'AllKiDz Probiotic', 'gummies', 9);

  insert into public.pending_child_claims (email, child_id, role)
  values ('mohamad.yonos@gmail.com', v_child, 'owner');

  foreach v_table in array array[
    'daily_logs', 'daily_log_outbursts', 'medication_dose_changes',
    'checklists', 'training_plans', 'ai_insights'
  ] loop
    execute format('update public.%I set child_id = %L where child_id is null', v_table, v_child);
    execute format('alter table public.%I alter column child_id set not null', v_table);
    -- Temporary: lets the previously deployed app keep inserting rows. Removed in phase B.
    execute format('alter table public.%I alter column child_id set default %L', v_table, v_child);
  end loop;
end $$;

create unique index daily_logs_child_date_unique_idx on public.daily_logs (child_id, log_date);
create index daily_log_outbursts_child_date_idx
  on public.daily_log_outbursts (child_id, log_date, period, occurrence_order);
create index medication_dose_changes_child_lookup_idx
  on public.medication_dose_changes (child_id, med_key, time_of_day, effective_date desc, changed_at desc);
create unique index checklists_child_slug_unique_idx on public.checklists (child_id, slug);
create unique index training_plans_child_name_unique_idx on public.training_plans (child_id, name);
create index ai_insights_child_created_idx on public.ai_insights (child_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Auth hooks
-- ---------------------------------------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;

  insert into public.child_members (child_id, user_id, role)
  select c.child_id, new.id, c.role
  from public.pending_child_claims c
  where lower(c.email) = lower(new.email)
  on conflict do nothing;

  delete from public.pending_child_claims where lower(email) = lower(new.email);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.ensure_child_has_owner()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.role = 'owner'
     and (tg_op = 'DELETE' or new.role <> 'owner')
     and exists (select 1 from public.children where id = old.child_id)
     and not exists (
       select 1 from public.child_members
       where child_id = old.child_id and role = 'owner' and user_id <> old.user_id
     ) then
    raise exception 'Each child needs at least one owner. Add another owner or delete the child instead.'
      using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger child_members_keep_owner
  before update or delete on public.child_members
  for each row execute function public.ensure_child_has_owner();

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

create function public.create_child(p_nickname text, p_avatar text default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_child uuid;
begin
  if v_user is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if (select count(*) from public.children where created_by = v_user) >= 20 then
    raise exception 'Child limit reached' using errcode = 'P0001';
  end if;

  insert into public.children (nickname, avatar, created_by)
  values (btrim(p_nickname), nullif(btrim(coalesce(p_avatar, '')), ''), v_user)
  returning id into v_child;

  insert into public.child_members (child_id, user_id, role) values (v_child, v_user, 'owner');
  perform public.seed_default_triggers(v_child);
  return v_child;
end;
$$;

create function public.create_child_invite(p_child_id uuid, p_role text default 'caregiver')
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_token text;
begin
  if not public.has_child_role(p_child_id, array['owner']) then
    raise exception 'Only owners can invite caregivers' using errcode = '42501';
  end if;
  if p_role not in ('owner', 'caregiver', 'viewer') then
    raise exception 'Invalid role' using errcode = '22023';
  end if;

  v_token := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_');
  insert into public.child_invites (child_id, role, token_hash, created_by)
  values (p_child_id, p_role, encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid());
  return v_token;
end;
$$;

create function public.accept_child_invite(p_token text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_invite public.child_invites;
begin
  if v_user is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  select * into v_invite
  from public.child_invites
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and accepted_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'This invite link is invalid, expired, or already used.' using errcode = 'P0001';
  end if;

  insert into public.child_members (child_id, user_id, role)
  values (v_invite.child_id, v_user, v_invite.role)
  on conflict (child_id, user_id) do nothing;

  update public.child_invites
  set accepted_by = v_user, accepted_at = now()
  where id = v_invite.id;

  return v_invite.child_id;
end;
$$;

create function public.save_daily_log(
  p_child_id uuid,
  p_log_date date,
  p_log jsonb,
  p_outbursts jsonb default '[]'::jsonb
)
returns public.daily_logs
language plpgsql security invoker set search_path = ''
as $$
declare
  v_row public.daily_logs;
begin
  if not public.has_child_role(p_child_id, array['owner', 'caregiver']) then
    raise exception 'You do not have permission to edit this child''s log' using errcode = '42501';
  end if;

  insert into public.daily_logs as d (
    child_id, log_date, sleep_quality,
    morning_mood, morning_had_outburst, morning_outburst_minutes, morning_outburst_time,
    morning_outburst_trigger, morning_appetite, morning_meds, morning_doses,
    evening_mood, evening_had_outburst, evening_outburst_minutes, evening_outburst_time,
    evening_outburst_trigger, evening_appetite, evening_meds, evening_doses,
    notes
  )
  select
    p_child_id, p_log_date, r.sleep_quality,
    r.morning_mood, coalesce(r.morning_had_outburst, false), r.morning_outburst_minutes,
    r.morning_outburst_time, r.morning_outburst_trigger, r.morning_appetite, r.morning_meds,
    r.morning_doses,
    r.evening_mood, coalesce(r.evening_had_outburst, false), r.evening_outburst_minutes,
    r.evening_outburst_time, r.evening_outburst_trigger, r.evening_appetite, r.evening_meds,
    r.evening_doses,
    r.notes
  from jsonb_populate_record(null::public.daily_logs, p_log) r
  on conflict (child_id, log_date) do update set
    sleep_quality = excluded.sleep_quality,
    morning_mood = excluded.morning_mood,
    morning_had_outburst = excluded.morning_had_outburst,
    morning_outburst_minutes = excluded.morning_outburst_minutes,
    morning_outburst_time = excluded.morning_outburst_time,
    morning_outburst_trigger = excluded.morning_outburst_trigger,
    morning_appetite = excluded.morning_appetite,
    morning_meds = excluded.morning_meds,
    morning_doses = excluded.morning_doses,
    evening_mood = excluded.evening_mood,
    evening_had_outburst = excluded.evening_had_outburst,
    evening_outburst_minutes = excluded.evening_outburst_minutes,
    evening_outburst_time = excluded.evening_outburst_time,
    evening_outburst_trigger = excluded.evening_outburst_trigger,
    evening_appetite = excluded.evening_appetite,
    evening_meds = excluded.evening_meds,
    evening_doses = excluded.evening_doses,
    notes = excluded.notes
  returning * into v_row;

  delete from public.daily_log_outbursts
  where child_id = p_child_id and log_date = p_log_date;

  insert into public.daily_log_outbursts (
    child_id, log_date, period, occurrence_order, outburst_time, outburst_minutes, outburst_trigger
  )
  select
    p_child_id, p_log_date, o.period, coalesce(o.occurrence_order, 0),
    o.outburst_time, o.outburst_minutes, o.outburst_trigger
  from jsonb_populate_recordset(null::public.daily_log_outbursts, coalesce(p_outbursts, '[]'::jsonb)) o
  where o.period in ('morning', 'evening');

  return v_row;
end;
$$;

create function public.add_child_trigger(p_child_id uuid, p_label text)
returns public.child_triggers
language plpgsql security definer set search_path = ''
as $$
declare
  v_label text := btrim(regexp_replace(coalesce(p_label, ''), '\s+', ' ', 'g'));
  v_row public.child_triggers;
begin
  if not public.has_child_role(p_child_id, array['owner', 'caregiver']) then
    raise exception 'You do not have permission to edit triggers' using errcode = '42501';
  end if;
  if char_length(v_label) not between 1 and 40 then
    raise exception 'Trigger names must be 1-40 characters' using errcode = '22023';
  end if;

  update public.child_triggers
  set is_active = true
  where child_id = p_child_id and lower(label) = lower(v_label)
  returning * into v_row;

  if found then
    return v_row;
  end if;

  insert into public.child_triggers (child_id, label, sort_order, created_by)
  values (
    p_child_id,
    v_label,
    coalesce((select max(sort_order) + 1 from public.child_triggers where child_id = p_child_id), 0),
    auth.uid()
  )
  returning * into v_row;
  return v_row;
end;
$$;

create function public.rename_child_trigger(
  p_trigger_id uuid,
  p_label text,
  p_update_history boolean default false
)
returns public.child_triggers
language plpgsql security definer set search_path = ''
as $$
declare
  v_label text := btrim(regexp_replace(coalesce(p_label, ''), '\s+', ' ', 'g'));
  v_old public.child_triggers;
  v_row public.child_triggers;
begin
  select * into v_old from public.child_triggers where id = p_trigger_id;
  if not found or not public.has_child_role(v_old.child_id, array['owner', 'caregiver']) then
    raise exception 'You do not have permission to edit triggers' using errcode = '42501';
  end if;
  if char_length(v_label) not between 1 and 40 then
    raise exception 'Trigger names must be 1-40 characters' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.child_triggers
    where child_id = v_old.child_id and lower(label) = lower(v_label) and id <> p_trigger_id
  ) then
    raise exception 'A trigger with that name already exists' using errcode = '23505';
  end if;

  update public.child_triggers set label = v_label where id = p_trigger_id returning * into v_row;

  if p_update_history and v_old.label <> v_label then
    update public.daily_log_outbursts
    set outburst_trigger = v_label
    where child_id = v_old.child_id and outburst_trigger = v_old.label;

    update public.daily_logs
    set morning_outburst_trigger = case when morning_outburst_trigger = v_old.label then v_label else morning_outburst_trigger end,
        evening_outburst_trigger = case when evening_outburst_trigger = v_old.label then v_label else evening_outburst_trigger end
    where child_id = v_old.child_id
      and (morning_outburst_trigger = v_old.label or evening_outburst_trigger = v_old.label);
  end if;

  return v_row;
end;
$$;

-- Lock down function execution: helpers are for policies and signed-in users only.
revoke execute on function
  public.is_child_member(uuid),
  public.has_child_role(uuid, text[]),
  public.shares_child_with(uuid),
  public.checklist_child_id(uuid),
  public.training_plan_child_id(uuid),
  public.training_item_child_id(uuid),
  public.seed_default_triggers(uuid),
  public.handle_new_user(),
  public.ensure_child_has_owner(),
  public.create_child(text, text),
  public.create_child_invite(uuid, text),
  public.accept_child_invite(text),
  public.save_daily_log(uuid, date, jsonb, jsonb),
  public.add_child_trigger(uuid, text),
  public.rename_child_trigger(uuid, text, boolean)
from public, anon;

grant execute on function
  public.is_child_member(uuid),
  public.has_child_role(uuid, text[]),
  public.shares_child_with(uuid),
  public.checklist_child_id(uuid),
  public.training_plan_child_id(uuid),
  public.training_item_child_id(uuid),
  public.create_child(text, text),
  public.create_child_invite(uuid, text),
  public.accept_child_invite(text),
  public.save_daily_log(uuid, date, jsonb, jsonb),
  public.add_child_trigger(uuid, text),
  public.rename_child_trigger(uuid, text, boolean)
to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- New tables are protected immediately. Policies on the existing tables are
-- created now but only take effect when phase B enables RLS on them.
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.children enable row level security;
alter table public.child_members enable row level security;
alter table public.child_invites enable row level security;
alter table public.child_medications enable row level security;
alter table public.child_triggers enable row level security;
alter table public.pending_child_claims enable row level security;

create policy "Members read profiles they share a child with" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.shares_child_with(id));
create policy "Users update their own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Members read their children" on public.children
  for select to authenticated using (public.is_child_member(id));
create policy "Owners update children" on public.children
  for update to authenticated
  using (public.has_child_role(id, array['owner']))
  with check (public.has_child_role(id, array['owner']));
create policy "Owners delete children" on public.children
  for delete to authenticated using (public.has_child_role(id, array['owner']));

create policy "Members read co-members" on public.child_members
  for select to authenticated using (public.is_child_member(child_id));
create policy "Owners change member roles" on public.child_members
  for update to authenticated
  using (public.has_child_role(child_id, array['owner']))
  with check (public.has_child_role(child_id, array['owner']));
create policy "Owners remove members and members leave" on public.child_members
  for delete to authenticated
  using (user_id = (select auth.uid()) or public.has_child_role(child_id, array['owner']));

create policy "Owners read invites" on public.child_invites
  for select to authenticated using (public.has_child_role(child_id, array['owner']));
create policy "Owners revoke invites" on public.child_invites
  for delete to authenticated using (public.has_child_role(child_id, array['owner']));

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'child_medications', 'child_triggers', 'daily_logs', 'daily_log_outbursts',
    'medication_dose_changes', 'checklists', 'training_plans'
  ] loop
    execute format(
      'create policy "Members read" on public.%I for select to authenticated using (public.is_child_member(child_id))',
      v_table);
    execute format(
      'create policy "Editors insert" on public.%I for insert to authenticated with check (public.has_child_role(child_id, array[''owner'', ''caregiver'']))',
      v_table);
    execute format(
      'create policy "Editors update" on public.%I for update to authenticated using (public.has_child_role(child_id, array[''owner'', ''caregiver''])) with check (public.has_child_role(child_id, array[''owner'', ''caregiver'']))',
      v_table);
    execute format(
      'create policy "Editors delete" on public.%I for delete to authenticated using (public.has_child_role(child_id, array[''owner'', ''caregiver'']))',
      v_table);
  end loop;
end $$;

create policy "Members read" on public.checklist_items
  for select to authenticated using (public.is_child_member(public.checklist_child_id(checklist_id)));
create policy "Editors write" on public.checklist_items
  for all to authenticated
  using (public.has_child_role(public.checklist_child_id(checklist_id), array['owner', 'caregiver']))
  with check (public.has_child_role(public.checklist_child_id(checklist_id), array['owner', 'caregiver']));

create policy "Members read" on public.training_plan_items
  for select to authenticated using (public.is_child_member(public.training_plan_child_id(plan_id)));
create policy "Editors write" on public.training_plan_items
  for all to authenticated
  using (public.has_child_role(public.training_plan_child_id(plan_id), array['owner', 'caregiver']))
  with check (public.has_child_role(public.training_plan_child_id(plan_id), array['owner', 'caregiver']));

create policy "Members read" on public.training_plan_progress
  for select to authenticated using (public.is_child_member(public.training_item_child_id(training_item_id)));
create policy "Editors write" on public.training_plan_progress
  for all to authenticated
  using (public.has_child_role(public.training_item_child_id(training_item_id), array['owner', 'caregiver']))
  with check (public.has_child_role(public.training_item_child_id(training_item_id), array['owner', 'caregiver']));

create policy "Members read ai insights" on public.ai_insights
  for select to authenticated using (public.is_child_member(child_id));
