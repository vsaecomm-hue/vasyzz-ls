-- =====================================================================
-- VASYZZ LS · 0002 · Health: nutrition, activity, body, sleep,
-- hydration, supplements
-- Idempotency: log tables carry client_id (generated per form submit)
-- with UNIQUE (user_id, client_id) so retries never duplicate rows.
-- =====================================================================

do $$ begin
  create type public.meal_type as enum ('breakfast', 'lunch', 'snack', 'dinner', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  -- raw = peso en crudo, cooked = peso cocinado, na = no aplica (p.ej. yogur)
  create type public.food_state as enum ('raw', 'cooked', 'na');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- foods: personal food database. Nutrients are per 100 g (or 100 ml).
-- ---------------------------------------------------------------------
create table if not exists public.foods (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 160),
  brand         text check (char_length(brand) <= 120),
  barcode       text check (barcode ~ '^[0-9]{6,14}$'),
  state         public.food_state not null default 'na',
  kcal_100      numeric(7,2) not null check (kcal_100 between 0 and 1000),
  protein_100   numeric(6,2) not null default 0 check (protein_100 between 0 and 100),
  carbs_100     numeric(6,2) not null default 0 check (carbs_100 between 0 and 100),
  fat_100       numeric(6,2) not null default 0 check (fat_100 between 0 and 100),
  fiber_100     numeric(6,2) check (fiber_100 between 0 and 100),
  sugar_100     numeric(6,2) check (sugar_100 between 0 and 100),
  salt_100      numeric(6,2) check (salt_100 between 0 and 100),
  unit_label    text check (char_length(unit_label) <= 40),          -- p.ej. "huevo", "rebanada"
  unit_grams    numeric(7,2) check (unit_grams > 0 and unit_grams <= 5000),
  source        public.data_source not null default 'manual',
  is_favorite   boolean not null default false,
  times_used    integer not null default 0,
  last_used_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, user_id)
);
create unique index if not exists foods_user_barcode_uq on public.foods (user_id, barcode) where barcode is not null;
create index if not exists foods_user_name_trgm on public.foods using gin (name gin_trgm_ops);
create index if not exists foods_user_recent_idx on public.foods (user_id, last_used_at desc nulls last);
select private.secure_owned_table('public.foods');

-- ---------------------------------------------------------------------
-- food_entries: what was eaten. Nutrient values are snapshotted so that
-- editing a food never rewrites history; every value stays editable.
-- ---------------------------------------------------------------------
create table if not exists public.food_entries (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id    uuid,
  eaten_on     date not null,
  meal         public.meal_type not null default 'other',
  food_id      uuid,
  name         text not null check (char_length(name) between 1 and 160),
  state        public.food_state not null default 'na',
  quantity     numeric(8,2) not null check (quantity > 0),
  unit         text not null default 'g' check (unit in ('g', 'ml', 'unit')),
  grams        numeric(8,2) not null check (grams >= 0 and grams <= 10000),
  kcal         numeric(8,2) not null check (kcal >= 0),
  protein_g    numeric(7,2) not null default 0 check (protein_g >= 0),
  carbs_g      numeric(7,2) not null default 0 check (carbs_g >= 0),
  fat_g        numeric(7,2) not null default 0 check (fat_g >= 0),
  source       public.data_source not null default 'manual',
  note         text check (char_length(note) <= 500),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, client_id),
  foreign key (food_id, user_id) references public.foods (id, user_id) on delete set null (food_id)
);
create index if not exists food_entries_user_day_idx on public.food_entries (user_id, eaten_on, meal);
select private.secure_owned_table('public.food_entries');

-- ---------------------------------------------------------------------
-- saved_meals: favourite meals that can be logged again in one tap.
-- ---------------------------------------------------------------------
create table if not exists public.saved_meals (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 120),
  meal       public.meal_type,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
select private.secure_owned_table('public.saved_meals');

create table if not exists public.saved_meal_items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  saved_meal_id uuid not null,
  food_id       uuid,
  name          text not null check (char_length(name) between 1 and 160),
  state         public.food_state not null default 'na',
  quantity      numeric(8,2) not null check (quantity > 0),
  unit          text not null default 'g' check (unit in ('g', 'ml', 'unit')),
  grams         numeric(8,2) not null check (grams >= 0),
  kcal          numeric(8,2) not null check (kcal >= 0),
  protein_g     numeric(7,2) not null default 0,
  carbs_g       numeric(7,2) not null default 0,
  fat_g         numeric(7,2) not null default 0,
  position      smallint not null default 0,
  foreign key (saved_meal_id, user_id) references public.saved_meals (id, user_id) on delete cascade,
  foreign key (food_id, user_id) references public.foods (id, user_id) on delete set null (food_id)
);
select private.secure_owned_table('public.saved_meal_items');

-- ---------------------------------------------------------------------
-- activity_days: one row per day (steps, distance, active energy).
-- source/external_id prepared for Apple Health (HealthKit) sync.
-- ---------------------------------------------------------------------
create table if not exists public.activity_days (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day             date not null,
  steps           integer check (steps between 0 and 200000),
  distance_km     numeric(6,2) check (distance_km between 0 and 500),
  active_kcal     integer check (active_kcal between 0 and 20000),
  active_minutes  integer check (active_minutes between 0 and 1440),
  resting_hr      smallint check (resting_hr between 20 and 250),
  avg_hr          smallint check (avg_hr between 20 and 250),
  source          public.data_source not null default 'manual',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, day)
);
select private.secure_owned_table('public.activity_days');

create table if not exists public.cardio_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id    uuid,
  day          date not null,
  started_at   timestamptz,
  kind         text not null check (kind in ('walk', 'run', 'bike', 'swim', 'elliptical', 'rowing', 'stairs', 'hiit', 'other')),
  duration_min numeric(6,1) not null check (duration_min > 0 and duration_min <= 1440),
  distance_km  numeric(6,2) check (distance_km >= 0),
  kcal         integer check (kcal >= 0),
  avg_hr       smallint check (avg_hr between 20 and 250),
  max_hr       smallint check (max_hr between 20 and 250),
  note         text check (char_length(note) <= 500),
  source       public.data_source not null default 'manual',
  external_id  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, client_id),
  unique (user_id, source, external_id)
);
create index if not exists cardio_user_day_idx on public.cardio_sessions (user_id, day desc);
select private.secure_owned_table('public.cardio_sessions');

-- ---------------------------------------------------------------------
-- Body tracker
-- ---------------------------------------------------------------------
create table if not exists public.body_weights (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  measured_on   date not null,
  weight_kg     numeric(5,2) not null check (weight_kg between 20 and 400),
  body_fat_pct  numeric(4,1) check (body_fat_pct between 2 and 70),
  note          text check (char_length(note) <= 300),
  source        public.data_source not null default 'manual',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, measured_on)       -- one weigh-in per day (upsert)
);
select private.secure_owned_table('public.body_weights');

create table if not exists public.body_measurements (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  measured_on  date not null,
  neck_cm      numeric(5,1) check (neck_cm between 10 and 100),
  shoulders_cm numeric(5,1) check (shoulders_cm between 40 and 250),
  chest_cm     numeric(5,1) check (chest_cm between 40 and 250),
  waist_cm     numeric(5,1) check (waist_cm between 40 and 250),
  hips_cm      numeric(5,1) check (hips_cm between 40 and 250),
  arm_l_cm     numeric(5,1) check (arm_l_cm between 10 and 100),
  arm_r_cm     numeric(5,1) check (arm_r_cm between 10 and 100),
  thigh_l_cm   numeric(5,1) check (thigh_l_cm between 20 and 150),
  thigh_r_cm   numeric(5,1) check (thigh_r_cm between 20 and 150),
  calf_cm      numeric(5,1) check (calf_cm between 10 and 100),
  note         text check (char_length(note) <= 300),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, measured_on)
);
select private.secure_owned_table('public.body_measurements');

create table if not exists public.progress_photos (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  taken_on     date not null,
  pose         text not null default 'front' check (pose in ('front', 'side', 'back', 'other')),
  storage_path text not null unique,   -- '<user_id>/<uuid>.jpg' in private bucket
  note         text check (char_length(note) <= 300),
  created_at   timestamptz not null default now(),
  check (split_part(storage_path, '/', 1) = user_id::text)
);
create index if not exists progress_photos_user_idx on public.progress_photos (user_id, taken_on desc);
select private.secure_owned_table('public.progress_photos');

-- ---------------------------------------------------------------------
-- Sleep, hydration, supplements
-- ---------------------------------------------------------------------
create table if not exists public.sleep_logs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  night_of     date not null,           -- date on which you woke up
  bed_at       timestamptz,
  wake_at      timestamptz,
  duration_min integer not null check (duration_min between 0 and 1440),
  quality      smallint check (quality between 1 and 5),
  note         text check (char_length(note) <= 500),
  source       public.data_source not null default 'manual',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, night_of),
  check (bed_at is null or wake_at is null or wake_at > bed_at)
);
select private.secure_owned_table('public.sleep_logs');

create table if not exists public.water_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id  uuid,
  day        date not null,
  logged_at  timestamptz not null default now(),
  amount_ml  integer not null check (amount_ml between 1 and 5000),
  created_at timestamptz not null default now(),
  unique (user_id, client_id)
);
create index if not exists water_user_day_idx on public.water_logs (user_id, day);
select private.secure_owned_table('public.water_logs');

create table if not exists public.supplements (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name           text not null check (char_length(name) between 1 and 80),
  default_amount numeric(8,2) not null check (default_amount > 0),
  unit           text not null check (unit in ('g', 'mg', 'mcg', 'ml', 'caps', 'tab', 'scoop', 'ui')),
  schedule_time  time,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (id, user_id)
);
select private.secure_owned_table('public.supplements');

create table if not exists public.supplement_logs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id     uuid,
  supplement_id uuid not null,
  day           date not null,
  taken_at      timestamptz not null default now(),
  amount        numeric(8,2) not null check (amount > 0),
  unit          text not null,
  created_at    timestamptz not null default now(),
  unique (user_id, client_id),
  foreign key (supplement_id, user_id) references public.supplements (id, user_id) on delete cascade
);
create index if not exists supplement_logs_user_day_idx on public.supplement_logs (user_id, day);
select private.secure_owned_table('public.supplement_logs');
