
-- ===== TESTS (after phase B: RLS) =====
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', false);

insert into t_results select 'owner_sees_logs', (select count(*) from public.daily_logs) = 101, (select count(*)::text from public.daily_logs);
insert into t_results select 'owner_sees_triggers', (select count(*) from public.child_triggers) = 9, null;
insert into t_results select 'owner_sees_meds', (select count(*) from public.child_medications) = 10, null;
insert into t_results select 'owner_sees_plan_items', (select count(*) from public.training_plan_items) > 0, (select count(*)::text from public.training_plan_items);
insert into t_results select 'owner_sees_ai', (select count(*) from public.ai_insights) = 1, null;

insert into t_results select 'save_log',
  (public.save_daily_log(current_setting('test.yusuf')::uuid, '2030-01-01',
    '{"sleep_quality":4,"morning_mood":"Calm","morning_outburst_time":"09:30:00-05:00","morning_meds":{"b12":true}}',
    '[{"period":"morning","occurrence_order":0,"outburst_trigger":"TV","outburst_minutes":5,"outburst_time":"09:30:00-05:00"},{"period":"bogus"}]')).sleep_quality = 4, null;
insert into t_results select 'save_log_outbursts', (select count(*) from public.daily_log_outbursts where log_date = '2030-01-01') = 1, null;
insert into t_results select 'save_log_update',
  (public.save_daily_log(current_setting('test.yusuf')::uuid, '2030-01-01', '{"sleep_quality":2}', '[]')).sleep_quality = 2, null;
insert into t_results select 'save_log_update_single_row', (select count(*) from public.daily_logs where log_date = '2030-01-01') = 1, null;
insert into t_results select 'save_log_update_cleared_outbursts', (select count(*) from public.daily_log_outbursts where log_date = '2030-01-01') = 0, null;

select set_config('test.kid', public.create_child('  Test kid ', '🙂')::text, false);
insert into t_results select 'create_child', (select nickname from public.children where id = current_setting('test.kid')::uuid) = 'Test kid', null;
insert into t_results select 'create_child_triggers', (select count(*) from public.child_triggers where child_id = current_setting('test.kid')::uuid) = 9, null;
insert into t_results select 'add_trigger', (public.add_child_trigger(current_setting('test.kid')::uuid, '  Loud   noise ')).label = 'Loud noise', null;
insert into t_results select 'add_trigger_dedup',
  (public.add_child_trigger(current_setting('test.kid')::uuid, 'LOUD NOISE')).id = (select id from public.child_triggers where child_id = current_setting('test.kid')::uuid and label = 'Loud noise'), null;
insert into t_results select 'rename_trigger_history',
  (public.rename_child_trigger((select id from public.child_triggers where child_id = current_setting('test.yusuf')::uuid and label = 'No Clue'), 'Unknown', false)).label = 'Unknown', null;
select set_config('test.token', public.create_child_invite(current_setting('test.kid')::uuid, 'viewer'), false);
insert into t_results select 'same_day_two_children',
  (public.save_daily_log(current_setting('test.kid')::uuid, '2030-01-01', '{"sleep_quality":5}', '[]')).sleep_quality = 5, null;

do $$ begin
  begin
    delete from public.child_members where child_id = current_setting('test.yusuf')::uuid and user_id = '11111111-1111-1111-1111-111111111111';
    insert into t_results values ('last_owner_cannot_leave', false, 'deleted');
  exception when others then
    insert into t_results values ('last_owner_cannot_leave', true, sqlerrm);
  end;
end $$;

-- Stranger
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', false);
insert into t_results select 'stranger_no_logs', (select count(*) from public.daily_logs) = 0, (select count(*)::text from public.daily_logs);
insert into t_results select 'stranger_no_children', (select count(*) from public.children) = 0, null;
insert into t_results select 'stranger_no_plans', (select count(*) from public.training_plans) + (select count(*) from public.training_plan_items) + (select count(*) from public.checklist_items) = 0, null;
insert into t_results select 'stranger_no_ai', (select count(*) from public.ai_insights) = 0, null;
insert into t_results select 'stranger_no_profiles', (select count(*) from public.profiles) = 1, null;

do $$ begin
  begin
    insert into public.daily_logs (child_id, log_date) values (current_setting('test.yusuf')::uuid, '2030-02-02');
    insert into t_results values ('stranger_insert_blocked', false, 'inserted');
  exception when others then
    insert into t_results values ('stranger_insert_blocked', true, sqlerrm);
  end;
  begin
    perform public.save_daily_log(current_setting('test.yusuf')::uuid, '2030-02-02', '{}', '[]');
    insert into t_results values ('stranger_rpc_blocked', false, 'saved');
  exception when others then
    insert into t_results values ('stranger_rpc_blocked', true, sqlerrm);
  end;
  begin
    perform public.create_child_invite(current_setting('test.yusuf')::uuid, 'owner');
    insert into t_results values ('stranger_invite_blocked', false, 'created');
  exception when others then
    insert into t_results values ('stranger_invite_blocked', true, sqlerrm);
  end;
end $$;

update public.daily_logs set notes = 'hacked';
insert into t_results select 'stranger_update_noop', true, null;

insert into t_results select 'accept_invite', public.accept_child_invite(current_setting('test.token')) = current_setting('test.kid')::uuid, null;
insert into t_results select 'viewer_sees_child', (select count(*) from public.children) = 1, null;
insert into t_results select 'viewer_sees_owner_profile', (select count(*) from public.profiles) = 2, null;
do $$ begin
  begin
    perform public.accept_child_invite(current_setting('test.token'));
    insert into t_results values ('invite_single_use', false, 'reused');
  exception when others then
    insert into t_results values ('invite_single_use', true, sqlerrm);
  end;
  begin
    perform public.add_child_trigger(current_setting('test.kid')::uuid, 'Viewer trigger');
    insert into t_results values ('viewer_cannot_edit', false, 'added');
  exception when others then
    insert into t_results values ('viewer_cannot_edit', true, sqlerrm);
  end;
end $$;

-- Owner deletes the test child (cascade through members incl. sole owner)
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', false);
insert into t_results select 'stranger_update_was_noop', not exists (select 1 from public.daily_logs where notes = 'hacked'), null;
delete from public.children where id = current_setting('test.kid')::uuid;
insert into t_results select 'delete_child_cascades', not exists (select 1 from public.child_members where child_id = current_setting('test.kid')::uuid), null;

-- Anonymous
reset role;
set role anon;
insert into t_results select 'anon_no_logs', (select count(*) from public.daily_logs) = 0, null;
insert into t_results select 'anon_no_triggers', (select count(*) from public.child_triggers) = 0, null;
reset role;

select step, ok, detail from t_results;
