-- =====================================================================
-- VASYZZ LS · 0003 · Gym
-- exercises: global library (user_id null, read-only) + personal ones.
-- =====================================================================

create table if not exists public.exercises (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users (id) on delete cascade,  -- null = global library
  name         text not null check (char_length(name) between 1 and 100),
  muscle_group text not null check (muscle_group in (
    'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms',
    'quads', 'hamstrings', 'glutes', 'calves', 'abs', 'full_body', 'cardio', 'other'
  )),
  equipment    text check (equipment in ('barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band', 'smith', 'other')),
  notes        text check (char_length(notes) <= 500),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index if not exists exercises_global_name_uq on public.exercises (lower(name)) where user_id is null;
create unique index if not exists exercises_user_name_uq on public.exercises (user_id, lower(name)) where user_id is not null;

alter table public.exercises enable row level security;
alter table public.exercises force row level security;
create policy exercises_select on public.exercises for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
create policy exercises_insert on public.exercises for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy exercises_update on public.exercises for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy exercises_delete on public.exercises for delete to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.exercises from anon;
grant select, insert, update, delete on public.exercises to authenticated;
create trigger trg_set_updated_at before update on public.exercises
  for each row execute function private.set_updated_at();
alter table public.exercises alter column user_id set default auth.uid();

-- ---------------------------------------------------------------------
create table if not exists public.routines (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  notes      text check (char_length(notes) <= 1000),
  position   smallint not null default 0,
  archived   boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
select private.secure_owned_table('public.routines');

create table if not exists public.routine_exercises (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  routine_id      uuid not null,
  exercise_id     uuid not null references public.exercises (id) on delete restrict,
  position        smallint not null default 0,
  target_sets     smallint not null default 3 check (target_sets between 1 and 20),
  target_reps_min smallint check (target_reps_min between 1 and 100),
  target_reps_max smallint check (target_reps_max between 1 and 100),
  rest_seconds    smallint check (rest_seconds between 0 and 1800),
  notes           text check (char_length(notes) <= 300),
  foreign key (routine_id, user_id) references public.routines (id, user_id) on delete cascade
);
create index if not exists routine_exercises_routine_idx on public.routine_exercises (routine_id, position);
select private.secure_owned_table('public.routine_exercises');

-- ---------------------------------------------------------------------
create table if not exists public.workouts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id    uuid,
  routine_id   uuid,
  name         text not null check (char_length(name) between 1 and 80),
  performed_on date not null,
  started_at   timestamptz,
  ended_at     timestamptz,
  duration_min integer check (duration_min between 0 and 600),
  notes        text check (char_length(notes) <= 1000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, client_id),
  foreign key (routine_id, user_id) references public.routines (id, user_id) on delete set null (routine_id)
);
create index if not exists workouts_user_day_idx on public.workouts (user_id, performed_on desc);
select private.secure_owned_table('public.workouts');

create table if not exists public.workout_sets (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_id    uuid not null,
  exercise_id   uuid not null references public.exercises (id) on delete restrict,
  exercise_order smallint not null default 0,
  set_number    smallint not null check (set_number between 1 and 50),
  set_type      text not null default 'normal' check (set_type in ('warmup', 'normal', 'dropset', 'failure')),
  reps          smallint check (reps between 0 and 500),
  weight_kg     numeric(6,2) check (weight_kg between 0 and 1000),
  rpe           numeric(3,1) check (rpe between 1 and 10),
  rest_seconds  smallint check (rest_seconds between 0 and 1800),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade
);
create index if not exists workout_sets_workout_idx on public.workout_sets (workout_id, exercise_order, set_number);
create index if not exists workout_sets_exercise_idx on public.workout_sets (user_id, exercise_id);
select private.secure_owned_table('public.workout_sets');

-- ---------------------------------------------------------------------
-- Global exercise library (read-only for users)
-- ---------------------------------------------------------------------
insert into public.exercises (user_id, name, muscle_group, equipment) values
  (null, 'Press banca', 'chest', 'barbell'),
  (null, 'Press inclinado con mancuernas', 'chest', 'dumbbell'),
  (null, 'Aperturas en polea', 'chest', 'cable'),
  (null, 'Fondos en paralelas', 'triceps', 'bodyweight'),
  (null, 'Dominadas', 'back', 'bodyweight'),
  (null, 'Remo con barra', 'back', 'barbell'),
  (null, 'Jalón al pecho', 'back', 'cable'),
  (null, 'Remo en polea baja', 'back', 'cable'),
  (null, 'Peso muerto', 'hamstrings', 'barbell'),
  (null, 'Peso muerto rumano', 'hamstrings', 'barbell'),
  (null, 'Sentadilla', 'quads', 'barbell'),
  (null, 'Prensa de piernas', 'quads', 'machine'),
  (null, 'Extensión de cuádriceps', 'quads', 'machine'),
  (null, 'Curl femoral', 'hamstrings', 'machine'),
  (null, 'Hip thrust', 'glutes', 'barbell'),
  (null, 'Zancadas', 'quads', 'dumbbell'),
  (null, 'Elevación de gemelos', 'calves', 'machine'),
  (null, 'Press militar', 'shoulders', 'barbell'),
  (null, 'Elevaciones laterales', 'shoulders', 'dumbbell'),
  (null, 'Face pull', 'shoulders', 'cable'),
  (null, 'Curl con barra', 'biceps', 'barbell'),
  (null, 'Curl martillo', 'biceps', 'dumbbell'),
  (null, 'Extensión de tríceps en polea', 'triceps', 'cable'),
  (null, 'Press francés', 'triceps', 'barbell'),
  (null, 'Plancha', 'abs', 'bodyweight'),
  (null, 'Crunch en polea', 'abs', 'cable')
on conflict do nothing;
