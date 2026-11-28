-- =====================================================================
-- VASYZZ LS · 0001 · Core
-- Helpers, profiles, targets, dashboard configuration, integrations,
-- reminders. Every table holding personal data has RLS enabled and is
-- restricted to its owner (user_id = auth.uid()).
-- =====================================================================

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Applies the standard owner-only policies + updated_at trigger to a table.
-- Used by every module so security rules are identical everywhere.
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
-- Enums shared across modules
-- ---------------------------------------------------------------------
do $$ begin
  create type public.data_source as enum ('manual', 'apple_health', 'open_food_facts', 'ai', 'shopify', 'meta_ads', 'tiktok_ads', 'import');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.unit_system as enum ('metric', 'imperial');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  birth_date   date,
  sex          text check (sex in ('male', 'female', 'other')),
  height_cm    numeric(5,1) check (height_cm between 50 and 260),
  timezone     text not null default 'Europe/Madrid',
  locale       text not null default 'es-ES',
  currency     char(3) not null default 'EUR',
  unit_system  public.unit_system not null default 'metric',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
select private.secure_owned_table('public.profiles');
-- Profiles are created by the signup trigger and removed with the account.
revoke insert, delete on public.profiles from authenticated;

-- ---------------------------------------------------------------------
-- user_targets (daily / weekly goals that drive every module)
-- ---------------------------------------------------------------------
create table if not exists public.user_targets (
  user_id               uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  kcal                  integer check (kcal between 500 and 10000),
  protein_g             integer check (protein_g between 0 and 1000),
  carbs_g               integer check (carbs_g between 0 and 2000),
  fat_g                 integer check (fat_g between 0 and 1000),
  water_ml              integer check (water_ml between 0 and 20000),
  steps                 integer check (steps between 0 and 200000),
  sleep_hours           numeric(3,1) check (sleep_hours between 0 and 24),
  target_weight_kg      numeric(5,2) check (target_weight_kg between 20 and 400),
  workouts_per_week     smallint check (workouts_per_week between 0 and 14),
  english_minutes_week  integer check (english_minutes_week between 0 and 10000),
  monthly_savings       numeric(14,2) check (monthly_savings >= 0),
  updated_at            timestamptz not null default now()
);
select private.secure_owned_table('public.user_targets');
revoke insert, delete on public.user_targets from authenticated;

-- ---------------------------------------------------------------------
-- dashboard_widgets (configurable Overview cards)
-- ---------------------------------------------------------------------
create table if not exists public.dashboard_widgets (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  widget_key text not null check (widget_key in (
    'nutrition', 'activity', 'training', 'weight', 'sleep', 'water',
    'finance', 'goals', 'habits', 'business', 'tasks'
  )),
  position   smallint not null default 0,
  visible    boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, widget_key)
);
select private.secure_owned_table('public.dashboard_widgets');

-- ---------------------------------------------------------------------
-- integrations (status of external connections; NEVER stores secrets —
-- tokens live server-side in Supabase Vault / env when implemented)
-- ---------------------------------------------------------------------
create table if not exists public.integrations (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  provider     text not null check (provider in ('apple_health', 'shopify', 'meta_ads', 'tiktok_ads', 'open_food_facts', 'ai')),
  status       text not null default 'disconnected' check (status in ('disconnected', 'connected', 'error')),
  settings     jsonb not null default '{}'::jsonb,
  last_sync_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (user_id, provider)
);
select private.secure_owned_table('public.integrations');

-- ---------------------------------------------------------------------
-- reminders (generic; delivered by Web Push in Phase 5)
-- ---------------------------------------------------------------------
create table if not exists public.reminders (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entity_type  text not null check (entity_type in ('task', 'habit', 'supplement', 'water', 'custom')),
  entity_id    uuid,
  title        text not null check (char_length(title) between 1 and 120),
  remind_time  time,
  remind_at    timestamptz,
  days_of_week smallint[] check (days_of_week <@ array[1,2,3,4,5,6,7]::smallint[]),
  enabled      boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (remind_time is not null or remind_at is not null)
);
create index if not exists reminders_user_idx on public.reminders (user_id, enabled);
select private.secure_owned_table('public.reminders');
