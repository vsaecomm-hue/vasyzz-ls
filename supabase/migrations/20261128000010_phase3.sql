-- =====================================================================
-- VASYZZ LS · 0010 · Phase 3 — finance, business, productivity, English
-- Additive only.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Goals can be measured automatically from real data in their period.
-- metric = null → progress is entered manually.
-- ---------------------------------------------------------------------
alter table public.goals add column if not exists metric text
  check (metric in ('workouts', 'english_minutes', 'savings', 'steps_total', 'tasks_done', 'cardio_minutes'));

-- Spaced repetition for vocabulary (0 = new … 5 = long-term).
alter table public.english_vocab add column if not exists review_step smallint not null default 0 check (review_step between 0 and 10);
create index if not exists english_vocab_review_idx on public.english_vocab (user_id, next_review_on) where not mastered;

-- Last time each subscription was charged (for the "charged this cycle" state).
alter table public.subscriptions add column if not exists last_charged_on date;

-- Business: ad results per platform (ROAS) and per month.
create index if not exists biz_ad_spend_user_day_idx on public.biz_ad_spend (user_id, day);
create index if not exists biz_expenses_user_day_idx on public.biz_expenses (user_id, occurred_on);
create index if not exists events_user_idx on public.events (user_id);

-- ---------------------------------------------------------------------
-- Monthly finance summary (security_invoker → caller's RLS).
-- ---------------------------------------------------------------------
create or replace view public.v_finance_monthly with (security_invoker = true) as
select user_id, date_trunc('month', occurred_on)::date as month,
       coalesce(sum(amount) filter (where kind = 'income'), 0)::numeric(14,2)  as income,
       coalesce(sum(amount) filter (where kind = 'expense'), 0)::numeric(14,2) as expense
from public.transactions
group by user_id, date_trunc('month', occurred_on);

create or replace view public.v_savings_monthly with (security_invoker = true) as
select user_id, goal_id, date_trunc('month', occurred_on)::date as month, sum(amount)::numeric(14,2) as net
from public.savings_movements
group by user_id, goal_id, date_trunc('month', occurred_on);

grant select on public.v_finance_monthly, public.v_savings_monthly to authenticated;
revoke all on public.v_finance_monthly, public.v_savings_monthly from anon;

-- ---------------------------------------------------------------------
-- charge_subscription: records the charge as an expense and advances the
-- next charge date. Idempotent by client_id (a double tap charges once).
-- ---------------------------------------------------------------------
create or replace function public.charge_subscription(p_subscription_id uuid, p_day date, p_client_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  s record;
  inserted boolean;
begin
  select * into s from public.subscriptions where id = p_subscription_id and user_id = (select auth.uid());
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;

  insert into public.transactions (user_id, client_id, kind, amount, currency, occurred_on, category_id, subscription_id, description)
  values (s.user_id, p_client_id, 'expense', s.amount, s.currency, p_day, s.category_id, s.id, s.name)
  on conflict (user_id, client_id) do nothing;
  get diagnostics inserted = row_count;

  if inserted then
    update public.subscriptions
       set last_charged_on = p_day,
           next_charge_on = (greatest(coalesce(next_charge_on, p_day), p_day) + case billing_cycle
             when 'weekly' then interval '7 days'
             when 'monthly' then interval '1 month'
             when 'quarterly' then interval '3 months'
             else interval '1 year' end)::date
     where id = s.id;
  end if;
  return inserted;
end;
$$;
revoke all on function public.charge_subscription(uuid, date, uuid) from public, anon;
grant execute on function public.charge_subscription(uuid, date, uuid) to authenticated;
