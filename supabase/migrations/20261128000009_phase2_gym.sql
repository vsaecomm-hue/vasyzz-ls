-- =====================================================================
-- VASYZZ LS · 0009 · Phase 2 — Gym: live workouts, plan per workout,
-- idempotent sets, exercise-visibility hardening
-- =====================================================================

-- Workout lifecycle. Existing (quick-logged) workouts are complete.
alter table public.workouts add column if not exists status text not null default 'done'
  check (status in ('in_progress', 'done'));
create index if not exists workouts_user_status_idx on public.workouts (user_id, status) where status = 'in_progress';

-- Exercises planned/performed in a workout (kept even before any set exists).
create table if not exists public.workout_exercises (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_id      uuid not null,
  exercise_id     uuid not null references public.exercises (id) on delete restrict,
  position        smallint not null default 0,
  target_sets     smallint check (target_sets between 1 and 20),
  target_reps_min smallint check (target_reps_min between 1 and 100),
  target_reps_max smallint check (target_reps_max between 1 and 100),
  rest_seconds    smallint check (rest_seconds between 0 and 1800),
  notes           text check (char_length(notes) <= 300),
  created_at      timestamptz not null default now(),
  unique (id, user_id),
  foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade
);
create index if not exists workout_exercises_workout_idx on public.workout_exercises (workout_id, position);
create index if not exists workout_exercises_user_idx on public.workout_exercises (user_id);
create index if not exists workout_exercises_exercise_idx on public.workout_exercises (exercise_id);
select private.secure_owned_table('public.workout_exercises');

alter table public.workout_sets add column if not exists workout_exercise_id uuid;
alter table public.workout_sets add column if not exists client_id uuid;
do $$ begin
  alter table public.workout_sets add constraint workout_sets_we_fk
    foreign key (workout_exercise_id, user_id) references public.workout_exercises (id, user_id) on delete cascade;
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.workout_sets add constraint workout_sets_client_uq unique (user_id, client_id);
exception when duplicate_object then null; end $$;
create index if not exists workout_sets_we_idx on public.workout_sets (workout_exercise_id) where workout_exercise_id is not null;

-- ---------------------------------------------------------------------
-- Hardening: a row may only reference an exercise the user can see
-- (global library or their own), never another user's private exercise.
-- ---------------------------------------------------------------------
create or replace function private.exercise_visible(p_exercise_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.exercises e
    where e.id = p_exercise_id and (e.user_id is null or e.user_id = (select auth.uid()))
  )
$$;
grant usage on schema private to authenticated;
revoke all on function private.exercise_visible(uuid) from public, anon;
grant execute on function private.exercise_visible(uuid) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['public.routine_exercises', 'public.workout_exercises', 'public.workout_sets'] loop
    execute format('drop policy if exists owner_insert on %s', t);
    execute format('drop policy if exists owner_update on %s', t);
    execute format('create policy owner_insert on %s for insert to authenticated with check (user_id = (select auth.uid()) and private.exercise_visible(exercise_id))', t);
    execute format('create policy owner_update on %s for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and private.exercise_visible(exercise_id))', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- start_workout: creates a live workout, optionally copying the plan of a
-- routine or of a previous workout ("repeat"). Idempotent by client_id.
-- ---------------------------------------------------------------------
create or replace function public.start_workout(
  p_name text, p_day date, p_routine_id uuid, p_from_workout_id uuid, p_client_id uuid
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  wid uuid;
  wname text := nullif(trim(p_name), '');
begin
  select id into wid from public.workouts where user_id = uid and client_id = p_client_id;
  if wid is not null then return wid; end if;

  if wname is null and p_routine_id is not null then
    select name into wname from public.routines where id = p_routine_id and user_id = uid;
  elsif wname is null and p_from_workout_id is not null then
    select name into wname from public.workouts where id = p_from_workout_id and user_id = uid;
  end if;

  insert into public.workouts (user_id, client_id, routine_id, name, performed_on, started_at, status)
  values (uid, p_client_id, p_routine_id, coalesce(wname, 'Entrenamiento'), p_day, now(), 'in_progress')
  returning id into wid;

  if p_routine_id is not null then
    insert into public.workout_exercises (user_id, workout_id, exercise_id, position, target_sets, target_reps_min, target_reps_max, rest_seconds, notes)
    select uid, wid, re.exercise_id, re.position, re.target_sets, re.target_reps_min, re.target_reps_max, re.rest_seconds, re.notes
    from public.routine_exercises re where re.routine_id = p_routine_id and re.user_id = uid;
  elsif p_from_workout_id is not null then
    insert into public.workout_exercises (user_id, workout_id, exercise_id, position, target_sets, target_reps_min, target_reps_max, rest_seconds, notes)
    select uid, wid, we.exercise_id, we.position,
           coalesce(we.target_sets, (select count(*)::smallint from public.workout_sets s where s.workout_exercise_id = we.id and s.set_type <> 'warmup')),
           we.target_reps_min, we.target_reps_max, we.rest_seconds, we.notes
    from public.workout_exercises we where we.workout_id = p_from_workout_id and we.user_id = uid;
  end if;
  return wid;
end;
$$;
revoke all on function public.start_workout(text, date, uuid, uuid, uuid) from public, anon;
grant execute on function public.start_workout(text, date, uuid, uuid, uuid) to authenticated;

-- Per-session summary of one exercise (progression charts / history).
create or replace view public.v_exercise_sessions with (security_invoker = true) as
select s.user_id, s.exercise_id, w.id as workout_id, w.performed_on, w.name as workout_name,
       max(s.weight_kg) filter (where s.set_type <> 'warmup')                                        as top_weight_kg,
       round(max(case when s.set_type <> 'warmup' and s.reps between 1 and 12 then s.weight_kg * (1 + s.reps / 30.0) end), 1) as best_e1rm_kg,
       round(sum(coalesce(s.weight_kg, 0) * coalesce(s.reps, 0)) filter (where s.set_type <> 'warmup'), 1) as volume_kg,
       count(*) filter (where s.set_type <> 'warmup')::int                                             as work_sets,
       max(s.reps) filter (where s.set_type <> 'warmup')                                              as max_reps
from public.workout_sets s
join public.workouts w on w.id = s.workout_id
group by s.user_id, s.exercise_id, w.id;
grant select on public.v_exercise_sessions to authenticated;
revoke all on public.v_exercise_sessions from anon;

-- Least privilege: `private` is now usable by `authenticated` (for the policy
-- helper above), so revoke the default PUBLIC execute on every other function
-- there — including functions created later.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.exercise_visible(uuid) to authenticated;
alter default privileges in schema private revoke execute on functions from public;
