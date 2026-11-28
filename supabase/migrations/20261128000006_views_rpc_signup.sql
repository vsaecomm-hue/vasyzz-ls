-- =====================================================================
-- VASYZZ LS · 0006 · Storage, views, Overview RPC, signup bootstrap
-- =====================================================================

-- ---------------------------------------------------------------------
-- Private storage for progress photos: <user_id>/<file>
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress-photos', 'progress-photos', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do update set public = false;

drop policy if exists progress_photos_select on storage.objects;
drop policy if exists progress_photos_insert on storage.objects;
drop policy if exists progress_photos_update on storage.objects;
drop policy if exists progress_photos_delete on storage.objects;

create policy progress_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy progress_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy progress_photos_update on storage.objects for update to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy progress_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------
-- Views (security_invoker → RLS of the querying user applies)
-- ---------------------------------------------------------------------
create or replace view public.v_daily_nutrition with (security_invoker = true) as
select user_id, eaten_on as day,
       round(sum(kcal))::int       as kcal,
       round(sum(protein_g), 1)    as protein_g,
       round(sum(carbs_g), 1)      as carbs_g,
       round(sum(fat_g), 1)        as fat_g,
       count(*)::int               as entries
from public.food_entries
group by user_id, eaten_on;

create or replace view public.v_exercise_prs with (security_invoker = true) as
select s.user_id, s.exercise_id,
       max(s.weight_kg)                                             as max_weight_kg,
       max(s.reps)                                                  as max_reps,
       -- Epley estimated 1RM, only for sets of ≤ 12 reps
       round(max(case when s.reps between 1 and 12 then s.weight_kg * (1 + s.reps / 30.0) end), 1) as best_e1rm_kg,
       max(w.performed_on)                                          as last_performed_on,
       count(distinct s.workout_id)::int                            as sessions
from public.workout_sets s
join public.workouts w on w.id = s.workout_id
where s.set_type <> 'warmup'
group by s.user_id, s.exercise_id;

create or replace view public.v_weight_weekly with (security_invoker = true) as
select user_id, date_trunc('week', measured_on)::date as week_start,
       round(avg(weight_kg), 2) as avg_weight_kg,
       count(*)::int            as weigh_ins
from public.body_weights
group by user_id, date_trunc('week', measured_on);

create or replace view public.v_savings_balance with (security_invoker = true) as
select g.user_id, g.id as goal_id, g.slug, g.name, g.target_amount, g.target_date, g.position,
       coalesce(sum(m.amount), 0)::numeric(14,2) as balance
from public.savings_goals g
left join public.savings_movements m on m.goal_id = g.id
where not g.archived
group by g.id;

-- Business profitability per day.
--   Facturación neta = revenue − refunds
--   Beneficio bruto  = facturación neta − coste producto − envío − comisiones
--   Beneficio neto   = beneficio bruto − publicidad − otros gastos
create or replace view public.v_biz_daily with (security_invoker = true) as
with x as (
  select user_id, ordered_on as day, revenue, refunds, product_cost as cogs, shipping_cost as shipping,
         fees, 0::numeric as ad_spend, 0::numeric as other_expenses, 1 as orders
  from public.biz_orders where status in ('paid', 'fulfilled', 'refunded')
  union all
  select user_id, day, 0, 0, 0, 0, 0, spend, 0, 0 from public.biz_ad_spend
  union all
  select user_id, occurred_on, 0, 0, 0, 0, 0, 0, amount, 0 from public.biz_expenses
)
select user_id, day,
       sum(orders)::int                                               as orders,
       sum(revenue)::numeric(14,2)                                    as revenue,
       sum(refunds)::numeric(14,2)                                    as refunds,
       (sum(revenue) - sum(refunds))::numeric(14,2)                   as net_revenue,
       sum(cogs)::numeric(14,2)                                       as cogs,
       sum(shipping)::numeric(14,2)                                   as shipping,
       sum(fees)::numeric(14,2)                                       as fees,
       sum(ad_spend)::numeric(14,2)                                   as ad_spend,
       sum(other_expenses)::numeric(14,2)                             as other_expenses,
       (sum(revenue) - sum(refunds) - sum(cogs) - sum(shipping) - sum(fees))::numeric(14,2) as gross_profit,
       (sum(revenue) - sum(refunds) - sum(cogs) - sum(shipping) - sum(fees)
          - sum(ad_spend) - sum(other_expenses))::numeric(14,2)       as net_profit
from x
group by user_id, day;

grant select on public.v_daily_nutrition, public.v_exercise_prs, public.v_weight_weekly,
                public.v_savings_balance, public.v_biz_daily to authenticated;
revoke all on public.v_daily_nutrition, public.v_exercise_prs, public.v_weight_weekly,
              public.v_savings_balance, public.v_biz_daily from anon;

-- ---------------------------------------------------------------------
-- get_overview(day): one round-trip for the whole dashboard.
-- SECURITY INVOKER: runs with the caller's RLS, so it can only ever see
-- the caller's own rows. Every number comes from stored records.
-- ---------------------------------------------------------------------
create or replace function public.get_overview(p_day date)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  week_start date := date_trunc('week', p_day)::date;     -- ISO week, Monday
  month_start date := date_trunc('month', p_day)::date;
  month_end date := (date_trunc('month', p_day) + interval '1 month - 1 day')::date;
  result jsonb;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'day', p_day,
    'targets', (select to_jsonb(t) - 'user_id' - 'updated_at' from public.user_targets t where t.user_id = uid),
    'profile', (select jsonb_build_object('display_name', p.display_name, 'currency', p.currency, 'timezone', p.timezone)
                from public.profiles p where p.user_id = uid),
    'nutrition', (
      select jsonb_build_object(
        'kcal', coalesce(round(sum(kcal)), 0),
        'protein_g', coalesce(round(sum(protein_g), 1), 0),
        'carbs_g', coalesce(round(sum(carbs_g), 1), 0),
        'fat_g', coalesce(round(sum(fat_g), 1), 0),
        'entries', count(*))
      from public.food_entries where user_id = uid and eaten_on = p_day),
    'kcal_7d', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'kcal', coalesce(n.kcal, 0)) order by d), '[]'::jsonb)
      from generate_series(p_day - 6, p_day, interval '1 day') d
      left join (select eaten_on, round(sum(kcal))::int kcal from public.food_entries
                 where user_id = uid and eaten_on between p_day - 6 and p_day group by eaten_on) n
        on n.eaten_on = d::date),
    'water_ml', (select coalesce(sum(amount_ml), 0) from public.water_logs where user_id = uid and day = p_day),
    'activity', (
      select jsonb_build_object(
        'steps', a.steps, 'distance_km', a.distance_km, 'active_kcal', a.active_kcal, 'active_minutes', a.active_minutes,
        'cardio_min', (select coalesce(sum(duration_min), 0) from public.cardio_sessions c where c.user_id = uid and c.day = p_day))
      from (select 1) one
      left join public.activity_days a on a.user_id = uid and a.day = p_day),
    'sleep', (select jsonb_build_object('duration_min', s.duration_min, 'quality', s.quality, 'night_of', s.night_of)
              from public.sleep_logs s where s.user_id = uid and s.night_of <= p_day
              order by s.night_of desc limit 1),
    'weight', jsonb_build_object(
      'latest', (select jsonb_build_object('weight_kg', weight_kg, 'measured_on', measured_on)
                 from public.body_weights where user_id = uid and measured_on <= p_day
                 order by measured_on desc limit 1),
      'avg_7d', (select round(avg(weight_kg), 2) from public.body_weights
                 where user_id = uid and measured_on between p_day - 6 and p_day),
      'avg_prev_7d', (select round(avg(weight_kg), 2) from public.body_weights
                      where user_id = uid and measured_on between p_day - 13 and p_day - 7),
      'series', (select coalesce(jsonb_agg(jsonb_build_object('day', measured_on, 'weight_kg', weight_kg) order by measured_on), '[]'::jsonb)
                 from public.body_weights where user_id = uid and measured_on between p_day - 59 and p_day)),
    'training', jsonb_build_object(
      'today', (select count(*) from public.workouts where user_id = uid and performed_on = p_day),
      'week', (select count(*) from public.workouts where user_id = uid and performed_on between week_start and p_day),
      'month', (select count(*) from public.workouts where user_id = uid and performed_on between month_start and p_day),
      'last', (select jsonb_build_object('name', name, 'performed_on', performed_on, 'duration_min', duration_min)
               from public.workouts where user_id = uid and performed_on <= p_day
               order by performed_on desc, created_at desc limit 1)),
    'finance', (
      select jsonb_build_object(
        'income', coalesce(sum(amount) filter (where kind = 'income'), 0),
        'expense', coalesce(sum(amount) filter (where kind = 'expense'), 0),
        'balance', coalesce(sum(case when kind = 'income' then amount else -amount end), 0),
        'expense_today', coalesce(sum(amount) filter (where kind = 'expense' and occurred_on = p_day), 0),
        'savings_total', (select coalesce(sum(amount), 0) from public.savings_movements where user_id = uid),
        'saved_this_month', (select coalesce(sum(amount), 0) from public.savings_movements
                             where user_id = uid and occurred_on between month_start and month_end))
      from public.transactions where user_id = uid and occurred_on between month_start and month_end),
    'goals', jsonb_build_object(
      'active', (select count(*) from public.goals where user_id = uid and status = 'active' and period_end >= p_day),
      'items', (select coalesce(jsonb_agg(g order by g.period_end), '[]'::jsonb) from (
                  select id, title, period, period_end, target_value, current_value, unit
                  from public.goals where user_id = uid and status = 'active' and period_end >= p_day
                  order by period_end limit 5) g)),
    'tasks', jsonb_build_object(
      'pending', (select count(*) from public.tasks where user_id = uid and status = 'todo'),
      'overdue', (select count(*) from public.tasks where user_id = uid and status = 'todo' and due_on < p_day),
      'done_today', (select count(*) from public.tasks where user_id = uid and status = 'done'
                     and completed_at >= (p_day::timestamp at time zone coalesce((select timezone from public.profiles where user_id = uid), 'UTC'))),
      'items', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (
                  select id, title, due_on, priority from public.tasks
                  where user_id = uid and status = 'todo'
                  order by due_on nulls last, priority, created_at limit 5) t)),
    'habits', (
      select jsonb_build_object(
        'total', count(*),
        'done', count(*) filter (where coalesce(l.count, 0) >= h.target_count))
      from public.habits h
      left join public.habit_logs l on l.habit_id = h.id and l.day = p_day
      where h.user_id = uid and not h.archived and h.frequency = 'daily'
        and (h.days_of_week is null or extract(isodow from p_day)::smallint = any (h.days_of_week))),
    'business', (
      select jsonb_build_object(
        'orders', coalesce(sum(orders), 0),
        'net_revenue', coalesce(sum(net_revenue), 0),
        'gross_profit', coalesce(sum(gross_profit), 0),
        'ad_spend', coalesce(sum(ad_spend), 0),
        'net_profit', coalesce(sum(net_profit), 0))
      from public.v_biz_daily where user_id = uid and day between month_start and month_end),
    'widgets', (select coalesce(jsonb_agg(jsonb_build_object('key', widget_key, 'visible', visible) order by position), '[]'::jsonb)
                from public.dashboard_widgets where user_id = uid)
  ) into result;

  return result;
end;
$$;

revoke all on function public.get_overview(date) from public, anon;
grant execute on function public.get_overview(date) to authenticated;

-- ---------------------------------------------------------------------
-- Signup: optional allowlist (private app) + bootstrap rows
-- If private.signup_allowlist has at least one row, only those emails can
-- register — enforced in the database, so it also blocks direct API calls.
-- ---------------------------------------------------------------------
create table if not exists private.signup_allowlist (
  email text primary key check (email = lower(email))
);

create or replace function private.enforce_signup_allowlist()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from private.signup_allowlist)
     and not exists (select 1 from private.signup_allowlist where email = lower(new.email)) then
    raise exception 'signup_not_allowed' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_allowlist on auth.users;
create trigger on_auth_user_allowlist
  before insert on auth.users
  for each row execute function private.enforce_signup_allowlist();

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := new.id;
begin
  insert into public.profiles (user_id, display_name)
  values (uid, nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''))
  on conflict (user_id) do nothing;

  -- Neutral defaults; nutrition targets stay empty until the user sets them.
  insert into public.user_targets (user_id, water_ml, steps, sleep_hours, workouts_per_week)
  values (uid, 2500, 10000, 8, 4)
  on conflict (user_id) do nothing;

  insert into public.dashboard_widgets (user_id, widget_key, position)
  select uid, k, ord::smallint
  from unnest(array['nutrition', 'water', 'activity', 'training', 'weight', 'sleep',
                    'finance', 'tasks', 'habits', 'goals', 'business']) with ordinality as w(k, ord)
  on conflict do nothing;

  insert into public.finance_categories (user_id, kind, name, icon)
  values
    (uid, 'expense', 'Comida fuera', 'utensils'),
    (uid, 'expense', 'Supermercado', 'shopping-cart'),
    (uid, 'expense', 'Transporte', 'car'),
    (uid, 'expense', 'Vivienda', 'home'),
    (uid, 'expense', 'Ocio', 'party-popper'),
    (uid, 'expense', 'Salud y gimnasio', 'heart-pulse'),
    (uid, 'expense', 'Suscripciones', 'repeat'),
    (uid, 'expense', 'Tecnología', 'cpu'),
    (uid, 'expense', 'Ropa', 'shirt'),
    (uid, 'expense', 'Otros gastos', 'circle-dashed'),
    (uid, 'income', 'Nómina', 'briefcase'),
    (uid, 'income', 'Negocio', 'store'),
    (uid, 'income', 'Otros ingresos', 'plus-circle')
  on conflict do nothing;

  insert into public.savings_goals (user_id, slug, name, icon, position, target_date)
  values
    (uid, 'bali-2027', 'Bali 2027', 'plane', 0, null),
    (uid, 'ahorro-personal', 'Ahorro personal', 'piggy-bank', 1, null),
    (uid, 'tecnologia', 'Tecnología', 'laptop', 2, null),
    (uid, 'capital-negocio', 'Capital de negocio', 'trending-up', 3, null)
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
