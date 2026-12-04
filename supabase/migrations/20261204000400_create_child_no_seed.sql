-- New children start with empty medication and trigger lists.
-- Yusuf's existing seeded rows are unchanged. Example suggestions live in the UI only.

create or replace function public.create_child(p_nickname text, p_avatar text default null)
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
  return v_child;
end;
$$;
