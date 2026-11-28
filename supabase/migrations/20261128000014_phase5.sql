-- =====================================================================
-- Phase 5 · security hardening, push reminders, Apple Health ingest
-- Additive only: no existing data is modified or dropped.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Two-factor authentication enforced IN THE DATABASE.
--    Once a user has a verified TOTP factor, every personal table requires
--    an aal2 session (password + code). A stolen password alone reads nothing,
--    even if it bypassed the app. Users without 2FA are unaffected.
-- ---------------------------------------------------------------------
create or replace function private.mfa_satisfied()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors f
        where f.user_id = (select auth.uid()) and f.status = 'verified'
      );
$$;
revoke all on function private.mfa_satisfied() from public, anon;
grant execute on function private.mfa_satisfied() to authenticated;

create or replace function private.require_mfa(tbl regclass)
returns void
language plpgsql
set search_path = ''
as $$
begin
  execute format('drop policy if exists mfa_required on %s', tbl);
  execute format('create policy mfa_required on %s as restrictive for all to authenticated using ((select private.mfa_satisfied())) with check ((select private.mfa_satisfied()))', tbl);
end;
$$;

-- Every table that already has owner policies, plus user exercises.
do $$
declare r record;
begin
  for r in
    select distinct format('%I.%I', schemaname, tablename) as tbl
    from pg_policies
    where schemaname = 'public' and policyname in ('owner_select', 'exercises_select')
  loop
    perform private.require_mfa(r.tbl::regclass);
  end loop;
end $$;

drop policy if exists progress_photos_mfa on storage.objects;
create policy progress_photos_mfa on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'progress-photos' or (select private.mfa_satisfied()))
  with check (bucket_id <> 'progress-photos' or (select private.mfa_satisfied()));

-- Future tables created with secure_owned_table() get the same protection.
create or replace function private.secure_owned_table(tbl regclass)
returns void
language plpgsql
set search_path = ''
as $$
declare
  t text := tbl::text;
  has_updated boolean;
begin
  execute format('alter table %s enable row level security', t);
  execute format('alter table %s force row level security', t);

  execute format('drop policy if exists owner_select on %s', t);
  execute format('drop policy if exists owner_insert on %s', t);
  execute format('drop policy if exists owner_update on %s', t);
  execute format('drop policy if exists owner_delete on %s', t);

  execute format('create policy owner_select on %s for select to authenticated using (user_id = (select auth.uid()))', t);
  execute format('create policy owner_insert on %s for insert to authenticated with check (user_id = (select auth.uid()))', t);
  execute format('create policy owner_update on %s for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  execute format('create policy owner_delete on %s for delete to authenticated using (user_id = (select auth.uid()))', t);
  perform private.require_mfa(tbl);

  execute format('revoke all on %s from anon', t);
  execute format('grant select, insert, update, delete on %s to authenticated', t);

  select exists (
    select 1 from pg_attribute
    where attrelid = tbl and attname = 'updated_at' and not attisdropped
  ) into has_updated;

  if has_updated then
    execute format('drop trigger if exists trg_set_updated_at on %s', t);
    execute format('create trigger trg_set_updated_at before update on %s for each row execute function private.set_updated_at()', t);
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Web Push subscriptions (one per device/browser)
-- ---------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint     text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh       text not null check (char_length(p256dh) between 40 and 200),
  auth         text not null check (char_length(auth) between 10 and 100),
  device       text check (char_length(device) <= 120),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
select private.secure_owned_table('public.push_subscriptions');

-- ---------------------------------------------------------------------
-- 3. Reminder delivery log: each reminder fires at most once per local day
--    (or once for a one-off). Written only by claim_due_reminders().
-- ---------------------------------------------------------------------
create table if not exists public.reminder_deliveries (
  reminder_id uuid not null references public.reminders (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  fire_key    text not null,
  sent_at     timestamptz not null default now(),
  primary key (reminder_id, fire_key)
);
create index if not exists reminder_deliveries_user_idx on public.reminder_deliveries (user_id, sent_at desc);
alter table public.reminder_deliveries enable row level security;
alter table public.reminder_deliveries force row level security;
drop policy if exists owner_select on public.reminder_deliveries;
create policy owner_select on public.reminder_deliveries for select to authenticated using (user_id = (select auth.uid()));
select private.require_mfa('public.reminder_deliveries');
revoke all on public.reminder_deliveries from anon, authenticated;
grant select on public.reminder_deliveries to authenticated;

create index if not exists reminders_entity_idx on public.reminders (entity_type, entity_id);

-- Claims every reminder that is due now (within the last 30 minutes, in each
-- user's own timezone), skipping ones already satisfied (habit done today,
-- supplement taken, water goal reached, task completed). Claiming inserts the
-- delivery row first, so two overlapping cron runs never send twice.
-- Callable ONLY by the server (service_role); never by users.
create or replace function public.claim_due_reminders(p_now timestamptz default now())
returns table (reminder_id uuid, user_id uuid, title text, body text, url text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with base as (
    select r.*, (p_now at time zone p.timezone) as local_ts
    from public.reminders r
    join public.profiles p on p.user_id = r.user_id
    where r.enabled
      and exists (select 1 from public.push_subscriptions s where s.user_id = r.user_id)
  ),
  due as (
    select b.*,
      case when b.remind_at is not null then 'at:' || b.remind_at::text
           else 'day:' || b.local_ts::date::text end as key
    from base b
    where (b.remind_at is not null and b.remind_at <= p_now and b.remind_at > p_now - interval '1 day')
       or (b.remind_at is null
           and (b.local_ts::date + b.remind_time) <= b.local_ts
           and (b.local_ts::date + b.remind_time) > b.local_ts - interval '30 minutes'
           and (b.days_of_week is null or cardinality(b.days_of_week) = 0
                or extract(isodow from b.local_ts)::smallint = any (b.days_of_week)))
  ),
  pending as (
    select d.*,
      case d.entity_type
        when 'supplement' then (select s.name || ' · ' || trim(to_char(s.default_amount, 'FM9999990.##')) || ' ' || s.unit
                                from public.supplements s where s.id = d.entity_id and s.active)
        when 'habit' then (select h.name from public.habits h where h.id = d.entity_id and not h.archived)
        when 'task' then (select t.title from public.tasks t where t.id = d.entity_id and t.status <> 'done')
        when 'water' then (
          select format('Llevas %s de %s ml', coalesce(sum(w.amount_ml), 0), max(ut.water_ml))
          from public.user_targets ut
          left join public.water_logs w on w.user_id = ut.user_id and w.day = d.local_ts::date
          where ut.user_id = d.user_id and ut.water_ml is not null
          group by ut.user_id
          having coalesce(sum(w.amount_ml), 0) < max(ut.water_ml))
        else ''
      end as detail
    from due d
    where not exists (select 1 from public.reminder_deliveries x where x.reminder_id = d.id and x.fire_key = d.key)
      and case d.entity_type
        when 'supplement' then not exists (select 1 from public.supplement_logs l where l.supplement_id = d.entity_id and l.day = d.local_ts::date)
        when 'habit' then not exists (select 1 from public.habit_logs l where l.habit_id = d.entity_id and l.day = d.local_ts::date)
        else true
      end
  ),
  claimed as (
    insert into public.reminder_deliveries (reminder_id, user_id, fire_key)
    select p.id, p.user_id, p.key from pending p where p.detail is not null
    on conflict do nothing
    returning reminder_deliveries.reminder_id
  )
  select p.id, p.user_id, p.title,
    case p.entity_type
      when 'supplement' then 'Toca tomar: ' || p.detail
      when 'habit' then 'Hábito pendiente: ' || p.detail
      when 'task' then 'Tarea: ' || p.detail
      when 'water' then p.detail
      else 'Recordatorio'
    end,
    case p.entity_type
      when 'supplement' then '/health/supplements'
      when 'habit' then '/progress/habits'
      when 'task' then '/progress'
      when 'water' then '/health'
      else '/'
    end
  from pending p
  join claimed c on c.reminder_id = p.id;
end;
$$;
revoke all on function public.claim_due_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(timestamptz) to service_role;

-- ---------------------------------------------------------------------
-- 4. Apple Health via iOS Shortcuts: personal ingest tokens.
--    Only a SHA-256 hash is stored; the token is shown once.
-- ---------------------------------------------------------------------
create table if not exists public.ingest_tokens (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),
  token_hash   bytea not null unique check (octet_length(token_hash) = 32),
  prefix       text not null check (char_length(prefix) between 4 and 16),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz
);
create index if not exists ingest_tokens_user_idx on public.ingest_tokens (user_id);
select private.secure_owned_table('public.ingest_tokens');
revoke update on public.ingest_tokens from authenticated;

-- Server-only (service_role). Accepts { "days": [ { date, steps, active_kcal,
-- distance_km, resting_hr, weight_kg, body_fat_pct, sleep_minutes } ] }.
-- Idempotent: re-sending a day updates it. Values typed by hand in the app
-- are never overwritten by Health data.
create or replace function public.ingest_health(p_token text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_token uuid;
  d jsonb;
  v_day date;
  n_days int := 0;
  n_weights int := 0;
  n_sleep int := 0;
begin
  if p_token is null or char_length(p_token) < 20 or char_length(p_token) > 200 then
    raise exception 'invalid token' using errcode = '28000';
  end if;
  select t.user_id, t.id into v_user, v_token
  from public.ingest_tokens t
  where t.token_hash = sha256(convert_to(p_token, 'UTF8'));
  if v_user is null then
    raise exception 'invalid token' using errcode = '28000';
  end if;
  if jsonb_typeof(p_payload -> 'days') <> 'array' or jsonb_array_length(p_payload -> 'days') > 400 then
    raise exception 'days must be an array of at most 400 items' using errcode = '22023';
  end if;

  for d in select * from jsonb_array_elements(p_payload -> 'days') loop
    v_day := (d ->> 'date')::date;
    if v_day is null or v_day > current_date + 1 or v_day < current_date - 3650 then
      raise exception 'invalid date %', d ->> 'date' using errcode = '22023';
    end if;

    if d ?| array['steps', 'active_kcal', 'distance_km', 'resting_hr'] then
      insert into public.activity_days (user_id, day, steps, active_kcal, distance_km, resting_hr, source)
      values (v_user, v_day,
        round((d ->> 'steps')::numeric)::int, round((d ->> 'active_kcal')::numeric)::int,
        round((d ->> 'distance_km')::numeric, 2), round((d ->> 'resting_hr')::numeric)::smallint, 'apple_health')
      on conflict (user_id, day) do update set
        steps       = case when activity_days.source = 'manual' and activity_days.steps is not null then activity_days.steps else coalesce(excluded.steps, activity_days.steps) end,
        active_kcal = case when activity_days.source = 'manual' and activity_days.active_kcal is not null then activity_days.active_kcal else coalesce(excluded.active_kcal, activity_days.active_kcal) end,
        distance_km = case when activity_days.source = 'manual' and activity_days.distance_km is not null then activity_days.distance_km else coalesce(excluded.distance_km, activity_days.distance_km) end,
        resting_hr  = case when activity_days.source = 'manual' and activity_days.resting_hr is not null then activity_days.resting_hr else coalesce(excluded.resting_hr, activity_days.resting_hr) end;
      n_days := n_days + 1;
    end if;

    if d ? 'weight_kg' and (d ->> 'weight_kg') is not null then
      insert into public.body_weights (user_id, measured_on, weight_kg, body_fat_pct, source)
      values (v_user, v_day, round((d ->> 'weight_kg')::numeric, 2), round((d ->> 'body_fat_pct')::numeric, 1), 'apple_health')
      on conflict (user_id, measured_on) do update set
        weight_kg    = case when body_weights.source = 'manual' then body_weights.weight_kg else excluded.weight_kg end,
        body_fat_pct = case when body_weights.source = 'manual' then body_weights.body_fat_pct else coalesce(excluded.body_fat_pct, body_weights.body_fat_pct) end;
      n_weights := n_weights + 1;
    end if;

    if d ? 'sleep_minutes' and (d ->> 'sleep_minutes') is not null then
      insert into public.sleep_logs (user_id, night_of, duration_min, source)
      values (v_user, v_day, round((d ->> 'sleep_minutes')::numeric)::int, 'apple_health')
      on conflict (user_id, night_of) do update set
        duration_min = case when sleep_logs.source = 'manual' then sleep_logs.duration_min else excluded.duration_min end;
      n_sleep := n_sleep + 1;
    end if;
  end loop;

  update public.ingest_tokens set last_used_at = now() where id = v_token;
  return jsonb_build_object('days', n_days, 'weights', n_weights, 'sleep', n_sleep);
end;
$$;
revoke all on function public.ingest_health(text, jsonb) from public, anon, authenticated;
grant execute on function public.ingest_health(text, jsonb) to service_role;

-- ---------------------------------------------------------------------
-- 5. Deleting a supplement, habit or task removes its reminders too.
-- ---------------------------------------------------------------------
create or replace function private.drop_entity_reminders()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.reminders where entity_id = old.id and user_id = old.user_id and entity_type = tg_argv[0];
  return old;
end;
$$;
drop trigger if exists trg_drop_reminders on public.supplements;
create trigger trg_drop_reminders after delete on public.supplements for each row execute function private.drop_entity_reminders('supplement');
drop trigger if exists trg_drop_reminders on public.habits;
create trigger trg_drop_reminders after delete on public.habits for each row execute function private.drop_entity_reminders('habit');
drop trigger if exists trg_drop_reminders on public.tasks;
create trigger trg_drop_reminders after delete on public.tasks for each row execute function private.drop_entity_reminders('task');

-- ---------------------------------------------------------------------
-- 6. Restore from a VASYZZ LS export (JSON). SECURITY INVOKER: RLS and the
--    2FA policy apply; every row is re-owned by the caller. Rows that already
--    exist (same id or same natural key, e.g. one weight per day) are kept as
--    they are: restoring twice never duplicates anything.
-- ---------------------------------------------------------------------
create or replace function public.restore_backup(p_data jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  -- Parents before children (foreign keys).
  v_tables text[] := array[
    'exercises', 'foods', 'food_entries', 'saved_meals', 'saved_meal_items',
    'activity_days', 'cardio_sessions', 'body_weights', 'body_measurements',
    'sleep_logs', 'water_logs', 'supplements', 'supplement_logs',
    'routines', 'routine_exercises', 'workouts', 'workout_exercises', 'workout_sets',
    'finance_categories', 'subscriptions', 'transactions', 'savings_goals', 'savings_movements',
    'biz_suppliers', 'biz_products', 'biz_orders', 'biz_order_items', 'biz_campaigns', 'biz_ad_spend', 'biz_expenses',
    'goals', 'tasks', 'events', 'habits', 'habit_logs',
    'english_sessions', 'english_journal', 'english_vocab',
    'ai_conversations', 'ai_messages', 'reminders', 'dashboard_widgets', 'integrations'];
  v_uid uuid := (select auth.uid());
  t text;
  v_cols text;
  v_exprs text;
  v_rows jsonb;
  v_n int;
  v_result jsonb := '{}'::jsonb;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_data ->> 'app' is distinct from 'VASYZZ LS' or jsonb_typeof(p_data -> 'data') <> 'object' then
    raise exception 'not a VASYZZ LS export' using errcode = '22023';
  end if;

  foreach t in array v_tables loop
    v_rows := p_data -> 'data' -> t;
    continue when v_rows is null or jsonb_typeof(v_rows) <> 'array' or jsonb_array_length(v_rows) = 0;
    -- Re-own every row.
    select coalesce(jsonb_agg(r || jsonb_build_object('user_id', v_uid)), '[]'::jsonb) into v_rows
    from jsonb_array_elements(v_rows) r where jsonb_typeof(r) = 'object';
    -- Columns absent from the file take their default (e.g. logged_at = now()).
    select string_agg(format('%I', c.column_name), ', ' order by c.ordinal_position),
           string_agg(case when c.column_default is null then format('(x).%I', c.column_name)
                           else format('case when r ? %L then (x).%I else %s end', c.column_name, c.column_name, c.column_default) end,
                      ', ' order by c.ordinal_position)
      into v_cols, v_exprs
    from information_schema.columns c
    where c.table_schema = 'public' and c.table_name = t and c.is_generated = 'NEVER' and c.is_identity = 'NO';
    execute format(
      'insert into public.%I (%s) select %s from jsonb_array_elements($1) r, lateral jsonb_populate_record(null::public.%I, r) x on conflict do nothing',
      t, v_cols, v_exprs, t) using v_rows;
    get diagnostics v_n = row_count;
    v_result := v_result || jsonb_build_object(t, jsonb_build_object('in_file', jsonb_array_length(v_rows), 'restored', v_n));
  end loop;

  -- 1:1 settings: the file's values replace the current ones.
  if jsonb_typeof(p_data -> 'data' -> 'user_targets' -> 0) = 'object' then
    update public.user_targets t set
      kcal = x.kcal, protein_g = x.protein_g, carbs_g = x.carbs_g, fat_g = x.fat_g,
      water_ml = x.water_ml, steps = x.steps, sleep_hours = x.sleep_hours,
      target_weight_kg = x.target_weight_kg, workouts_per_week = x.workouts_per_week,
      english_minutes_week = x.english_minutes_week, monthly_savings = x.monthly_savings
    from jsonb_populate_record(null::public.user_targets, p_data -> 'data' -> 'user_targets' -> 0) x
    where t.user_id = v_uid;
  end if;
  if jsonb_typeof(p_data -> 'data' -> 'profiles' -> 0) = 'object' then
    update public.profiles p set
      display_name = coalesce(x.display_name, p.display_name), birth_date = coalesce(x.birth_date, p.birth_date),
      sex = coalesce(x.sex, p.sex), height_cm = coalesce(x.height_cm, p.height_cm),
      timezone = coalesce(x.timezone, p.timezone), currency = coalesce(x.currency, p.currency)
    from jsonb_populate_record(null::public.profiles, p_data -> 'data' -> 'profiles' -> 0) x
    where p.user_id = v_uid;
  end if;
  return v_result;
end;
$$;
revoke all on function public.restore_backup(jsonb) from public, anon;
grant execute on function public.restore_backup(jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- 7. Least privilege: Supabase's default grants include TRUNCATE (which
--    ignores RLS), REFERENCES and TRIGGER. The app never needs them.
-- ---------------------------------------------------------------------
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;
