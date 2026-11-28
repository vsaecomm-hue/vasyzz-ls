-- RLS + business-logic smoke test. Run against the LOCAL database only:
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f supabase/tests/rls_test.sql
-- Everything runs inside a transaction that is rolled back.
begin;

-- Two users (the signup trigger bootstraps their rows)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.local', '{"display_name":"Ana"}', now(), now()),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@test.local', '{}', now(), now());

do $$ begin
  assert (select count(*) from public.profiles where user_id in ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222')) = 2, 'profiles bootstrapped';
  assert (select count(*) from public.savings_goals where user_id = '11111111-1111-1111-1111-111111111111') = 4, 'savings goals bootstrapped';
  assert (select count(*) from public.dashboard_widgets where user_id = '11111111-1111-1111-1111-111111111111') = 11, 'widgets bootstrapped';
end $$;

-- ---- act as user A ----
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

insert into public.foods (name, kcal_100, protein_100) values ('Pollo de A', 120, 22);
insert into public.food_entries (client_id, eaten_on, meal, name, quantity, unit, grams, kcal, protein_g, carbs_g, fat_g)
values ('aaaaaaaa-0000-0000-0000-000000000001', '2026-11-28', 'lunch', 'Arroz cocido', 200, 'g', 200, 260, 5.4, 56, 0.6),
       ('aaaaaaaa-0000-0000-0000-000000000002', '2026-11-28', 'lunch', 'Pechuga de pollo (cruda)', 150, 'g', 150, 165, 34.5, 0, 2.7);

-- Idempotency: replaying the same client_id must not create a duplicate
insert into public.food_entries (client_id, eaten_on, meal, name, quantity, unit, grams, kcal)
values ('aaaaaaaa-0000-0000-0000-000000000001', '2026-11-28', 'lunch', 'Arroz cocido', 200, 'g', 200, 260)
on conflict (user_id, client_id) do nothing;

insert into public.water_logs (client_id, day, amount_ml) values (gen_random_uuid(), '2026-11-28', 500), (gen_random_uuid(), '2026-11-28', 250);
insert into public.body_weights (measured_on, weight_kg) values ('2026-11-27', 80.4), ('2026-11-28', 80.0);
insert into public.workouts (name, performed_on) values ('Push', '2026-11-28');
insert into public.transactions (kind, amount, occurred_on, description) values ('income', 2000, '2026-11-01', 'Nómina'), ('expense', 45.50, '2026-11-28', 'Cena');
insert into public.savings_movements (goal_id, amount, occurred_on)
  select id, 300, '2026-11-15' from public.savings_goals where slug = 'bali-2027';
insert into public.tasks (title, due_on) values ('Revisar campañas', '2026-11-28');
insert into public.biz_orders (ordered_on, revenue, refunds, product_cost, shipping_cost, fees) values ('2026-11-20', 100, 0, 30, 8, 3.5);
insert into public.biz_ad_spend (platform, day, spend) values ('meta', '2026-11-20', 25);
insert into public.subscriptions (name, amount, billing_cycle) values ('Netflix de A', 12.99, 'monthly');
insert into public.goals (title, period, period_start, period_end, target_value, metric) values ('Meta de A', 'monthly', '2026-11-01', '2026-11-30', 4, 'workouts');
insert into public.habits (name) values ('Hábito de A');
insert into public.english_vocab (term) values ('secret word');

do $$
declare o jsonb := public.get_overview('2026-11-28');
begin
  assert (o #>> '{nutrition,kcal}')::numeric = 425, 'kcal today = 425, got ' || (o #>> '{nutrition,kcal}');
  assert (o #>> '{nutrition,entries}')::int = 2, 'no duplicate entry';
  assert (o ->> 'water_ml')::int = 750, 'water 750';
  assert (o #>> '{weight,latest,weight_kg}')::numeric = 80.0, 'latest weight';
  assert (o #>> '{training,today}')::int = 1, 'one workout today';
  assert (o #>> '{finance,balance}')::numeric = 1954.50, 'balance';
  assert (o #>> '{finance,savings_total}')::numeric = 300, 'savings';
  assert (o #>> '{tasks,pending}')::int = 1, 'tasks';
  assert (o #>> '{business,net_revenue}')::numeric = 100, 'revenue';
  assert (o #>> '{business,gross_profit}')::numeric = 58.5, 'gross profit 100-30-8-3.5';
  assert (o #>> '{business,net_profit}')::numeric = 33.5, 'net profit = gross - ads';
  assert jsonb_array_length(o -> 'kcal_7d') = 7, '7-day series';
end $$;

-- ---- act as user B: must see nothing of A, and cannot write as A ----
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);

do $$
declare o jsonb := public.get_overview('2026-11-28');
begin
  assert (select count(*) from public.food_entries) = 0, 'B cannot read A food';
  assert (select count(*) from public.transactions) = 0, 'B cannot read A transactions';
  assert (select count(*) from public.profiles) = 1, 'B sees only own profile';
  assert (select count(*) from public.v_biz_daily) = 0, 'views respect RLS';
  assert (o #>> '{nutrition,kcal}')::numeric = 0, 'B overview is empty';
  assert (select count(*) from public.exercises) > 0, 'global exercise library readable';
end $$;

do $$ begin
  begin
    insert into public.food_entries (user_id, eaten_on, name, quantity, grams, kcal)
    values ('11111111-1111-1111-1111-111111111111', '2026-11-28', 'Hack', 1, 1, 1);
    raise exception 'B was able to insert as A';
  exception when insufficient_privilege then null;  -- RLS violation expected
  end;

  update public.transactions set amount = 1 where true;   -- affects 0 rows under RLS
  assert not found, 'B update touched nothing';

  begin
    -- B tries to attach a set to A's workout via composite FK → must fail
    insert into public.workout_sets (workout_id, exercise_id, set_number, reps, weight_kg)
    select w.id, (select id from public.exercises limit 1), 1, 5, 100
    from (select id from public.workouts) w;  -- B sees no workouts → inserts 0 rows
    assert not found, 'no cross-user set';
  end;

  begin
    update public.exercises set name = 'hacked' where user_id is null;
    assert not found, 'global library is read-only';
  end;
end $$;

-- ---- Phase 2: shared reference data is read-only; personal search is private ----
do $$ begin
  assert (select count(*) from public.reference_foods) > 50, 'reference foods readable';
  begin
    insert into public.reference_foods (name, kcal_100, protein_100, carbs_100, fat_100) values ('Hack', 1, 1, 1, 1);
    raise exception 'B could write reference foods';
  exception when insufficient_privilege then null;
  end;
  assert not exists (select 1 from public.search_foods('pollo', 50) where origin = 'mine'), 'B search never returns A personal foods';
  begin
    perform public.copy_meal('2026-11-28', 'lunch', '2026-11-28', 'lunch', gen_random_uuid());
    assert (select count(*) from public.food_entries) = 0, 'copy_meal cannot copy A entries into B';
  end;
end $$;

-- ---- Phase 3: B cannot see or act on A's finance/goals/habits/English ----
do $$
declare sid uuid; gid uuid;
begin
  reset role;
  select id into sid from public.subscriptions where name = 'Netflix de A';
  select id into gid from public.goals where title = 'Meta de A';
  set local role authenticated;
  assert (select count(*) from public.v_finance_monthly) = 0, 'B sees no monthly finance of A';
  assert (select count(*) from public.v_goals) = 0, 'B sees no goals of A';
  assert (select count(*) from public.habits) = 0, 'B sees no habits of A';
  assert (select count(*) from public.english_vocab) = 0, 'B sees no vocabulary of A';
  begin
    perform public.charge_subscription(sid, '2026-11-28', gen_random_uuid());
    raise exception 'B charged A subscription';
  exception when no_data_found then null;  -- P0002: not found for B
  end;
  begin
    insert into public.habit_logs (habit_id, day) select id, '2026-11-28' from public.habits;  -- 0 rows visible
    assert not found, 'B cannot log A habits';
  end;
end $$;

-- ---- Phase 4: assistant conversations are private; usage counter is per user ----
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
insert into public.ai_conversations (id, title) values ('cccccccc-0000-0000-0000-000000000001', 'Conv de A');
insert into public.ai_messages (conversation_id, role, content, client_id) values
  ('cccccccc-0000-0000-0000-000000000001', 'user', 'hola', 'cccccccc-0000-0000-0000-0000000000a1'),
  ('cccccccc-0000-0000-0000-000000000001', 'user', 'otra', 'cccccccc-0000-0000-0000-0000000000a2'),
  ('cccccccc-0000-0000-0000-000000000001', 'assistant', 'respuesta', null);
do $$ begin
  assert public.ai_usage_last_hour() = 2, 'A usage counts only own user messages';
  begin
    insert into public.ai_messages (conversation_id, role, content, client_id)
    values ('cccccccc-0000-0000-0000-000000000001', 'user', 'hola', 'cccccccc-0000-0000-0000-0000000000a1');
    raise exception 'duplicate client_id accepted';
  exception when unique_violation then null;
  end;
end $$;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
do $$ begin
  assert public.ai_usage_last_hour() = 0, 'B usage does not include A';
  assert (select count(*) from public.ai_conversations) = 0, 'B sees no conversations of A';
  assert (select count(*) from public.ai_messages) = 0, 'B sees no messages of A';
  begin
    insert into public.ai_messages (conversation_id, role, content) values ('cccccccc-0000-0000-0000-000000000001', 'user', 'intruso');
    raise exception 'B wrote into A conversation';
  exception when foreign_key_violation or insufficient_privilege then null;
  end;
  delete from public.ai_conversations where id = 'cccccccc-0000-0000-0000-000000000001';
  assert not found, 'B cannot delete A conversation';
end $$;

-- ---- Phase 5: 2FA enforced in the database ----
reset role;
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values ('dddddddd-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'test', 'totp', 'verified', now(), now(), 'x');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', true);
do $$ begin
  assert (select count(*) from public.food_entries) = 0, 'aal1 session of a 2FA account reads nothing';
  assert (select count(*) from public.profiles) = 0, 'aal1 cannot read profile';
  begin
    insert into public.water_logs (day, amount_ml) values ('2026-11-28', 250);
    raise exception 'aal1 wrote with 2FA enabled';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', true);
do $$ begin
  assert (select count(*) from public.food_entries) > 0, 'aal2 session reads own data';
end $$;
-- B has no factor: aal1 is enough.
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal1"}', true);
do $$ begin
  assert (select count(*) from public.profiles) = 1, 'user without 2FA works with aal1';
end $$;
reset role;
delete from auth.mfa_factors where id = 'dddddddd-0000-0000-0000-000000000001';

-- ---- Phase 5: reminders are claimed once, skip what is already done, server-only ----
reset role;
update public.profiles set timezone = 'UTC' where user_id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
values ('11111111-1111-1111-1111-111111111111', 'https://push.example/a', repeat('a', 87), repeat('b', 22));
insert into public.supplements (id, user_id, name, default_amount, unit) values
  ('eeeeeeee-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Creatina', 5, 'g'),
  ('eeeeeeee-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Vitamina D', 1, 'caps');
insert into public.reminders (user_id, entity_type, entity_id, title, remind_time) values
  ('11111111-1111-1111-1111-111111111111', 'supplement', 'eeeeeeee-0000-0000-0000-000000000001', 'Creatina', '10:00'),
  ('11111111-1111-1111-1111-111111111111', 'supplement', 'eeeeeeee-0000-0000-0000-000000000002', 'Vitamina D', '10:00'),
  ('11111111-1111-1111-1111-111111111111', 'custom', null, 'Estirar', '10:00'),
  ('11111111-1111-1111-1111-111111111111', 'custom', null, 'Más tarde', '18:00'),
  ('22222222-2222-2222-2222-222222222222', 'custom', null, 'Sin dispositivo', '10:00');
insert into public.supplement_logs (user_id, supplement_id, day, amount, unit)
values ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000002', '2026-11-28', 1, 'caps');
do $$
declare n int;
begin
  select count(*) into n from public.claim_due_reminders('2026-11-28 10:05:00+00');
  assert n = 2, format('due now: Creatina + Estirar (Vitamina D taken, 18:00 not due, B has no device), got %s', n);
  assert (select body from public.claim_due_reminders('2026-11-28 10:06:00+00') limit 1) is null, 'second run claims nothing';
  select count(*) into n from public.claim_due_reminders('2026-11-29 10:05:00+00');
  assert n = 3, format('next day all three fire again, got %s', n);
  select count(*) into n from public.claim_due_reminders('2026-11-29 11:00:00+00');
  assert n = 0, 'outside the 30 min window nothing fires';
end $$;
delete from public.supplements where id = 'eeeeeeee-0000-0000-0000-000000000001';
do $$ begin
  assert not exists (select 1 from public.reminders where entity_id = 'eeeeeeee-0000-0000-0000-000000000001'), 'deleting supplement deletes its reminder';
end $$;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
do $$ begin
  begin
    perform public.claim_due_reminders(now());
    raise exception 'user could call claim_due_reminders';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.ingest_health('vls_xxxxxxxxxxxxxxxxxxxxxxxx', '{"days":[]}');
    raise exception 'user could call ingest_health';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.reminder_deliveries (reminder_id, user_id, fire_key) select id, user_id, 'x' from public.reminders limit 1;
    raise exception 'user wrote deliveries';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---- Phase 5: Apple Health ingest ----
reset role;
insert into public.ingest_tokens (user_id, name, token_hash, prefix)
values ('11111111-1111-1111-1111-111111111111', 'iPhone', sha256(convert_to('vls_test_token_aaaaaaaaaaaaaaaa', 'UTF8')), 'vls_test_t');
insert into public.body_weights (user_id, measured_on, weight_kg, source) values ('11111111-1111-1111-1111-111111111111', '2026-11-20', 81, 'manual');
set local role service_role;
do $$
declare r jsonb;
begin
  r := public.ingest_health('vls_test_token_aaaaaaaaaaaaaaaa',
    '{"days":[{"date":"2026-11-27","steps":"8423","active_kcal":512.4,"distance_km":6.12,"weight_kg":80.35,"sleep_minutes":432},{"date":"2026-11-20","weight_kg":79}]}');
  assert (r ->> 'days')::int = 1 and (r ->> 'weights')::int = 2 and (r ->> 'sleep')::int = 1, 'ingest summary ' || r::text;
  r := public.ingest_health('vls_test_token_aaaaaaaaaaaaaaaa', '{"days":[{"date":"2026-11-27","steps":9000}]}');
  begin
    perform public.ingest_health('vls_wrong_token_aaaaaaaaaaaaaaa', '{"days":[]}');
    raise exception 'wrong token accepted';
  exception when invalid_authorization_specification then null;
  end;
end $$;
reset role;
do $$ begin
  assert (select steps from public.activity_days where user_id = '11111111-1111-1111-1111-111111111111' and day = '2026-11-27') = 9000, 'resend updates, no duplicate';
  assert (select active_kcal from public.activity_days where user_id = '11111111-1111-1111-1111-111111111111' and day = '2026-11-27') = 512, 'fields not sent are kept';
  assert (select count(*) from public.activity_days where user_id = '11111111-1111-1111-1111-111111111111' and day = '2026-11-27') = 1, 'one row per day';
  assert (select weight_kg from public.body_weights where user_id = '11111111-1111-1111-1111-111111111111' and measured_on = '2026-11-20') = 81, 'manual weight never overwritten';
  assert (select weight_kg from public.body_weights where user_id = '11111111-1111-1111-1111-111111111111' and measured_on = '2026-11-27') = 80.4, 'manual weight of that day kept';
  assert (select source::text || duration_min from public.sleep_logs where user_id = '11111111-1111-1111-1111-111111111111' and night_of = '2026-11-27') = 'apple_health432', 'sleep stored with source';
  assert (select last_used_at from public.ingest_tokens where prefix = 'vls_test_t') is not null, 'token use recorded';
end $$;

-- ---- Phase 5: restore is idempotent, re-owns rows, respects RLS ----
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
do $$
declare r jsonb; n int;
begin
  r := public.restore_backup(jsonb_build_object('app', 'VASYZZ LS', 'data', jsonb_build_object(
    'water_logs', jsonb_build_array(jsonb_build_object('id', 'ffffffff-0000-0000-0000-000000000001', 'user_id', '11111111-1111-1111-1111-111111111111', 'day', '2026-11-01', 'amount_ml', 500)),
    'user_targets', jsonb_build_array(jsonb_build_object('user_id', '11111111-1111-1111-1111-111111111111', 'kcal', 2345)),
    'habits', jsonb_build_array(jsonb_build_object('id', 'ffffffff-0000-0000-0000-000000000002', 'name', 'Leer', 'frequency', 'daily', 'target_count', 1)),
    'habit_logs', jsonb_build_array(jsonb_build_object('habit_id', 'ffffffff-0000-0000-0000-000000000002', 'day', '2026-11-01', 'count', 1)))));
  assert (r -> 'water_logs' ->> 'restored')::int = 1, 'restored ' || r::text;
  assert (select user_id from public.water_logs where id = 'ffffffff-0000-0000-0000-000000000001') = '22222222-2222-2222-2222-222222222222', 'row re-owned by caller';
  assert (select kcal from public.user_targets) = 2345, 'targets restored onto the caller';
  r := public.restore_backup(jsonb_build_object('app', 'VASYZZ LS', 'data', jsonb_build_object(
    'water_logs', jsonb_build_array(jsonb_build_object('id', 'ffffffff-0000-0000-0000-000000000001', 'day', '2026-11-01', 'amount_ml', 500)),
    'habit_logs', jsonb_build_array(jsonb_build_object('habit_id', 'ffffffff-0000-0000-0000-000000000002', 'day', '2026-11-01', 'count', 1)))));
  assert (r -> 'water_logs' ->> 'restored')::int = 0 and (r -> 'habit_logs' ->> 'restored')::int = 0, 'second restore adds nothing';
  select count(*) into n from public.habit_logs where habit_id = 'ffffffff-0000-0000-0000-000000000002';
  assert n = 1, 'no duplicate habit logs';
  begin
    perform public.restore_backup('{"app":"otra","data":{}}');
    raise exception 'foreign file accepted';
  exception when invalid_parameter_value then null;
  end;
end $$;

-- ---- anon sees nothing ----
reset role;
set local role anon;
do $$ begin
  begin
    perform 1 from public.food_entries;
    raise exception 'anon could read';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
select 'ALL RLS TESTS PASSED' as result;
rollback;
