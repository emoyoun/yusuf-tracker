-- Accounts phase C: retire the one-time ownership claim.
--
-- Apply only AFTER mohamad.yonos@gmail.com has signed up and appears in
-- child_members as owner of the Yusuf child.

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

drop table if exists public.pending_child_claims;
