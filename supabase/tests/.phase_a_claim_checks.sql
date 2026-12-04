
-- ===== TESTS (between phase A and B: claim) =====
create temp table t_results (step text, ok boolean, detail text);
grant all on t_results to authenticated, anon;

insert into auth.users (id, email, aud, role)
values ('11111111-1111-1111-1111-111111111111', 'Mohamad.Yonos@gmail.com', 'authenticated', 'authenticated'),
       ('22222222-2222-2222-2222-222222222222', 'stranger@example.com', 'authenticated', 'authenticated');

insert into t_results select 'claim_gives_owner', exists (select 1 from public.child_members where user_id = '11111111-1111-1111-1111-111111111111' and role = 'owner'), null;
insert into t_results select 'claim_consumed', not exists (select 1 from public.pending_child_claims), null;
insert into t_results select 'profiles_created', (select count(*) from public.profiles) = 2, null;
insert into t_results select 'all_logs_attached', not exists (select 1 from public.daily_logs where child_id is null), null;
select set_config('test.yusuf', (select id::text from public.children where nickname = 'Yusuf'), false);
