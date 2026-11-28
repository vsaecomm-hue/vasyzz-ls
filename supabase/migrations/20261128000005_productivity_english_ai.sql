-- =====================================================================
-- VASYZZ LS · 0005 · Productivity, habits, English, AI assistant
-- =====================================================================

create table if not exists public.goals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 160),
  period        text not null check (period in ('daily', 'weekly', 'monthly', 'yearly', 'custom')),
  period_start  date not null,
  period_end    date not null,
  area          text not null default 'general' check (area in ('general', 'health', 'gym', 'finance', 'business', 'english', 'personal')),
  target_value  numeric(14,2),
  current_value numeric(14,2) not null default 0,
  unit          text check (char_length(unit) <= 20),
  status        text not null default 'active' check (status in ('active', 'done', 'abandoned')),
  completed_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, user_id),
  check (period_end >= period_start)
);
create index if not exists goals_user_status_idx on public.goals (user_id, status, period_end);
select private.secure_owned_table('public.goals');

create table if not exists public.tasks (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id    uuid,
  title        text not null check (char_length(title) between 1 and 200),
  notes        text check (char_length(notes) <= 2000),
  due_on       date,
  due_time     time,
  priority     smallint not null default 2 check (priority between 1 and 3),  -- 1 alta · 2 media · 3 baja
  status       text not null default 'todo' check (status in ('todo', 'done')),
  completed_at timestamptz,
  goal_id      uuid,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, client_id),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete set null (goal_id)
);
create index if not exists tasks_user_status_idx on public.tasks (user_id, status, due_on);
select private.secure_owned_table('public.tasks');

create table if not exists public.events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 160),
  starts_at  timestamptz not null,
  ends_at    timestamptz,
  all_day    boolean not null default false,
  notes      text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);
create index if not exists events_user_start_idx on public.events (user_id, starts_at);
select private.secure_owned_table('public.events');

create table if not exists public.habits (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 80),
  icon          text check (char_length(icon) <= 40),
  frequency     text not null default 'daily' check (frequency in ('daily', 'weekly')),
  target_count  smallint not null default 1 check (target_count between 1 and 100),  -- per day (daily) / per week (weekly)
  days_of_week  smallint[] check (days_of_week <@ array[1,2,3,4,5,6,7]::smallint[]),
  archived      boolean not null default false,
  position      smallint not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, user_id)
);
select private.secure_owned_table('public.habits');

create table if not exists public.habit_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id   uuid not null,
  day        date not null,
  count      smallint not null default 1 check (count between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (habit_id, day),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);
create index if not exists habit_logs_user_day_idx on public.habit_logs (user_id, day);
select private.secure_owned_table('public.habit_logs');

-- ---------------------------------------------------------------------
-- English tracker
-- ---------------------------------------------------------------------
create table if not exists public.english_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id    uuid,
  practiced_on date not null,
  minutes      integer not null check (minutes between 1 and 1440),
  activity     text not null default 'other' check (activity in ('listening', 'speaking', 'reading', 'writing', 'vocabulary', 'grammar', 'class', 'app', 'other')),
  note         text check (char_length(note) <= 1000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, client_id)
);
create index if not exists english_sessions_user_day_idx on public.english_sessions (user_id, practiced_on desc);
select private.secure_owned_table('public.english_sessions');

create table if not exists public.english_journal (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_on   date not null,
  title      text check (char_length(title) <= 160),
  body       text not null check (char_length(body) between 1 and 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select private.secure_owned_table('public.english_journal');

create table if not exists public.english_vocab (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  term           text not null check (char_length(term) between 1 and 120),
  meaning        text check (char_length(meaning) <= 500),
  example        text check (char_length(example) <= 500),
  mastered       boolean not null default false,
  next_review_on date,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index if not exists english_vocab_term_uq on public.english_vocab (user_id, lower(term));
select private.secure_owned_table('public.english_vocab');

-- ---------------------------------------------------------------------
-- AI assistant history
-- ---------------------------------------------------------------------
create table if not exists public.ai_conversations (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text check (char_length(title) <= 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
select private.secure_owned_table('public.ai_conversations');

create table if not exists public.ai_messages (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  conversation_id uuid not null,
  role            text not null check (role in ('user', 'assistant', 'tool')),
  content         text not null,
  tool_data       jsonb,
  provider        text,
  model           text,
  created_at      timestamptz not null default now(),
  foreign key (conversation_id, user_id) references public.ai_conversations (id, user_id) on delete cascade
);
create index if not exists ai_messages_conv_idx on public.ai_messages (conversation_id, created_at);
select private.secure_owned_table('public.ai_messages');
