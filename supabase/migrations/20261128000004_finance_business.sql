-- =====================================================================
-- VASYZZ LS · 0004 · Finance + Business (VSA Trends)
-- Money is numeric(14,2), always positive; direction comes from `kind`.
-- =====================================================================

do $$ begin
  create type public.txn_kind as enum ('income', 'expense');
exception when duplicate_object then null; end $$;

create table if not exists public.finance_categories (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind           public.txn_kind not null,
  name           text not null check (char_length(name) between 1 and 60),
  icon           text check (char_length(icon) <= 40),
  monthly_budget numeric(14,2) check (monthly_budget >= 0),
  archived       boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, kind, name)
);
select private.secure_owned_table('public.finance_categories');

create table if not exists public.subscriptions (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name           text not null check (char_length(name) between 1 and 80),
  amount         numeric(14,2) not null check (amount > 0),
  currency       char(3) not null default 'EUR',
  billing_cycle  text not null default 'monthly' check (billing_cycle in ('weekly', 'monthly', 'quarterly', 'yearly')),
  next_charge_on date,
  category_id    uuid,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (id, user_id),
  foreign key (category_id, user_id) references public.finance_categories (id, user_id) on delete set null (category_id)
);
select private.secure_owned_table('public.subscriptions');

create table if not exists public.transactions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id       uuid,
  kind            public.txn_kind not null,
  amount          numeric(14,2) not null check (amount > 0 and amount < 100000000),
  currency        char(3) not null default 'EUR',
  occurred_on     date not null,
  category_id     uuid,
  subscription_id uuid,
  description     text check (char_length(description) <= 200),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, client_id),
  foreign key (category_id, user_id) references public.finance_categories (id, user_id) on delete set null (category_id),
  foreign key (subscription_id, user_id) references public.subscriptions (id, user_id) on delete set null (subscription_id)
);
create index if not exists transactions_user_day_idx on public.transactions (user_id, occurred_on desc);
select private.secure_owned_table('public.transactions');

-- Savings pots: Bali 2027, Ahorro personal, Tecnología, Capital de negocio…
create table if not exists public.savings_goals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slug          text not null check (slug ~ '^[a-z0-9-]{1,40}$'),
  name          text not null check (char_length(name) between 1 and 60),
  target_amount numeric(14,2) check (target_amount > 0),
  target_date   date,
  icon          text check (char_length(icon) <= 40),
  position      smallint not null default 0,
  archived      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, slug)
);
select private.secure_owned_table('public.savings_goals');

-- Positive amount = deposit, negative = withdrawal.
create table if not exists public.savings_movements (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id   uuid,
  goal_id     uuid not null,
  amount      numeric(14,2) not null check (amount <> 0),
  occurred_on date not null,
  note        text check (char_length(note) <= 200),
  created_at  timestamptz not null default now(),
  unique (user_id, client_id),
  foreign key (goal_id, user_id) references public.savings_goals (id, user_id) on delete cascade
);
create index if not exists savings_movements_goal_idx on public.savings_movements (goal_id, occurred_on);
select private.secure_owned_table('public.savings_movements');

-- =====================================================================
-- Business · VSA Trends
-- Facturación (revenue) ≠ beneficio. See view v_biz_daily for formulas.
-- =====================================================================
create table if not exists public.biz_suppliers (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 120),
  contact    text check (char_length(contact) <= 200),
  website    text check (char_length(website) <= 300),
  notes      text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
select private.secure_owned_table('public.biz_suppliers');

create table if not exists public.biz_products (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  supplier_id uuid,
  name        text not null check (char_length(name) between 1 and 160),
  sku         text check (char_length(sku) <= 60),
  price       numeric(12,2) check (price >= 0),
  unit_cost   numeric(12,2) check (unit_cost >= 0),
  shipping_cost numeric(12,2) check (shipping_cost >= 0),
  active      boolean not null default true,
  external_id text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, user_id),
  foreign key (supplier_id, user_id) references public.biz_suppliers (id, user_id) on delete set null (supplier_id)
);
create unique index if not exists biz_products_sku_uq on public.biz_products (user_id, sku) where sku is not null;
select private.secure_owned_table('public.biz_products');

create table if not exists public.biz_orders (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id         uuid,
  order_number      text check (char_length(order_number) <= 60),
  ordered_on        date not null,
  channel           text not null default 'shopify' check (channel in ('shopify', 'manual', 'marketplace', 'other')),
  status            text not null default 'paid' check (status in ('pending', 'paid', 'fulfilled', 'refunded', 'cancelled')),
  revenue           numeric(12,2) not null check (revenue >= 0),      -- facturado al cliente (IVA incl. según tu config)
  refunds           numeric(12,2) not null default 0 check (refunds >= 0),
  product_cost      numeric(12,2) not null default 0 check (product_cost >= 0),  -- COGS
  shipping_cost     numeric(12,2) not null default 0 check (shipping_cost >= 0),
  fees              numeric(12,2) not null default 0 check (fees >= 0),          -- comisiones pasarela/plataforma
  source            public.data_source not null default 'manual',
  external_id       text,
  note              text check (char_length(note) <= 500),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, client_id),
  unique (user_id, source, external_id)
);
create index if not exists biz_orders_user_day_idx on public.biz_orders (user_id, ordered_on desc);
select private.secure_owned_table('public.biz_orders');

create table if not exists public.biz_order_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  order_id   uuid not null,
  product_id uuid,
  name       text not null check (char_length(name) between 1 and 160),
  quantity   integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  unit_cost  numeric(12,2) not null default 0 check (unit_cost >= 0),
  foreign key (order_id, user_id) references public.biz_orders (id, user_id) on delete cascade,
  foreign key (product_id, user_id) references public.biz_products (id, user_id) on delete set null (product_id)
);
select private.secure_owned_table('public.biz_order_items');

create table if not exists public.biz_campaigns (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  platform    text not null check (platform in ('meta', 'tiktok', 'google', 'other')),
  name        text not null check (char_length(name) between 1 and 160),
  status      text not null default 'active' check (status in ('active', 'paused', 'ended')),
  product_id  uuid,
  external_id text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, user_id),
  foreign key (product_id, user_id) references public.biz_products (id, user_id) on delete set null (product_id)
);
select private.secure_owned_table('public.biz_campaigns');

-- Daily ad results per platform (and optionally per campaign).
create table if not exists public.biz_ad_spend (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id          uuid,
  platform           text not null check (platform in ('meta', 'tiktok', 'google', 'other')),
  campaign_id        uuid,
  day                date not null,
  spend              numeric(12,2) not null check (spend >= 0),
  impressions        integer check (impressions >= 0),
  clicks             integer check (clicks >= 0),
  purchases          integer check (purchases >= 0),
  attributed_revenue numeric(12,2) check (attributed_revenue >= 0),
  source             public.data_source not null default 'manual',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (user_id, client_id),
  foreign key (campaign_id, user_id) references public.biz_campaigns (id, user_id) on delete set null (campaign_id)
);
create unique index if not exists biz_ad_spend_day_uq
  on public.biz_ad_spend (user_id, platform, coalesce(campaign_id, '00000000-0000-0000-0000-000000000000'::uuid), day);
select private.secure_owned_table('public.biz_ad_spend');

-- Other operating costs: apps, tools, samples, etc.
create table if not exists public.biz_expenses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id   uuid,
  occurred_on date not null,
  category    text not null default 'other' check (category in ('apps', 'tools', 'samples', 'content', 'fees', 'taxes', 'other')),
  amount      numeric(12,2) not null check (amount > 0),
  description text check (char_length(description) <= 200),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, client_id)
);
select private.secure_owned_table('public.biz_expenses');
