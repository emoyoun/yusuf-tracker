-- Internal trigger/seed helpers must not be callable via PostgREST RPC.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.ensure_child_has_owner() from public, anon, authenticated;
revoke execute on function public.seed_default_triggers(uuid) from public, anon, authenticated;
