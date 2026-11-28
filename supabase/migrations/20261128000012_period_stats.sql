-- =====================================================================
-- VASYZZ LS · 0012 · Period statistics (shared by Stats pages, reports
-- and the AI assistant — one source of truth). SECURITY INVOKER: only the
-- caller's rows are visible (RLS). Every number comes from stored records.
-- =====================================================================

create or replace function public.get_period_stats(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_to < p_from or p_to - p_from > 1100 then
    raise exception 'invalid_range' using errcode = '22023';
  end if;

  return jsonb_build_object(
    'from', p_from, 'to', p_to, 'days', p_to - p_from + 1,

    'nutrition', (
      select jsonb_build_object(
        'days_logged', count(*),
        'avg_kcal', round(avg(kcal)),
        'avg_protein_g', round(avg(protein_g), 1),
        'avg_carbs_g', round(avg(carbs_g), 1),
        'avg_fat_g', round(avg(fat_g), 1),
        'total_kcal', coalesce(sum(kcal), 0))
      from (select eaten_on, sum(kcal) kcal, sum(protein_g) protein_g, sum(carbs_g) carbs_g, sum(fat_g) fat_g
            from public.food_entries where user_id = uid and eaten_on between p_from and p_to group by eaten_on) d),

    'training', jsonb_build_object(
      'workouts', (select count(*) from public.workouts where user_id = uid and status = 'done' and performed_on between p_from and p_to),
      'training_days', (select count(distinct performed_on) from public.workouts where user_id = uid and status = 'done' and performed_on between p_from and p_to),
      'work_sets', (select count(*) from public.workout_sets s join public.workouts w on w.id = s.workout_id
                    where s.user_id = uid and w.performed_on between p_from and p_to and s.set_type <> 'warmup'),
      'volume_kg', (select coalesce(round(sum(s.weight_kg * s.reps)), 0) from public.workout_sets s join public.workouts w on w.id = s.workout_id
                    where s.user_id = uid and w.performed_on between p_from and p_to and s.set_type <> 'warmup'),
      'cardio_minutes', (select coalesce(sum(duration_min), 0) from public.cardio_sessions where user_id = uid and day between p_from and p_to),
      'cardio_km', (select coalesce(sum(distance_km), 0) from public.cardio_sessions where user_id = uid and day between p_from and p_to)),

    'activity', (
      select jsonb_build_object('days_with_steps', count(steps), 'avg_steps', round(avg(steps)), 'total_steps', coalesce(sum(steps), 0),
                                'total_km', coalesce(sum(distance_km), 0))
      from public.activity_days where user_id = uid and day between p_from and p_to),

    'weight', (
      select jsonb_build_object(
        'weigh_ins', count(*),
        'first_kg', (array_agg(weight_kg order by measured_on))[1],
        'last_kg', (array_agg(weight_kg order by measured_on desc))[1],
        'first_on', min(measured_on), 'last_on', max(measured_on),
        'change_kg', (array_agg(weight_kg order by measured_on desc))[1] - (array_agg(weight_kg order by measured_on))[1],
        'avg_kg', round(avg(weight_kg), 2))
      from public.body_weights where user_id = uid and measured_on between p_from and p_to),

    'sleep', (
      select jsonb_build_object('nights', count(*), 'avg_minutes', round(avg(duration_min)), 'avg_quality', round(avg(quality), 1))
      from public.sleep_logs where user_id = uid and night_of between p_from and p_to),

    'water', (
      select jsonb_build_object('days_logged', count(*), 'avg_ml', round(avg(ml)))
      from (select day, sum(amount_ml) ml from public.water_logs where user_id = uid and day between p_from and p_to group by day) d),

    'finance', jsonb_build_object(
      'income', (select coalesce(sum(amount), 0) from public.transactions where user_id = uid and kind = 'income' and occurred_on between p_from and p_to),
      'expense', (select coalesce(sum(amount), 0) from public.transactions where user_id = uid and kind = 'expense' and occurred_on between p_from and p_to),
      'savings_net', (select coalesce(sum(amount), 0) from public.savings_movements where user_id = uid and occurred_on between p_from and p_to),
      'top_expense_categories', (
        select coalesce(jsonb_agg(jsonb_build_object('category', name, 'amount', amount) order by amount desc), '[]'::jsonb)
        from (select coalesce(c.name, 'Sin categoría') name, sum(t.amount) amount
              from public.transactions t left join public.finance_categories c on c.id = t.category_id
              where t.user_id = uid and t.kind = 'expense' and t.occurred_on between p_from and p_to
              group by 1 order by 2 desc limit 5) x)),

    'business', (
      select jsonb_build_object(
        'orders', coalesce(sum(orders), 0), 'net_revenue', coalesce(sum(net_revenue), 0),
        'gross_profit', coalesce(sum(gross_profit), 0), 'ad_spend', coalesce(sum(ad_spend), 0),
        'other_expenses', coalesce(sum(other_expenses), 0), 'net_profit', coalesce(sum(net_profit), 0))
      from public.v_biz_daily where user_id = uid and day between p_from and p_to),

    'productivity', jsonb_build_object(
      'tasks_done', (select count(*) from public.tasks where user_id = uid and status = 'done' and completed_at::date between p_from and p_to),
      'tasks_created', (select count(*) from public.tasks where user_id = uid and created_at::date between p_from and p_to),
      'habit_checkins', (select coalesce(sum(count), 0) from public.habit_logs where user_id = uid and day between p_from and p_to),
      'goals_completed', (select count(*) from public.goals where user_id = uid and status = 'done' and completed_at::date between p_from and p_to)),

    'english', jsonb_build_object(
      'minutes', (select coalesce(sum(minutes), 0) from public.english_sessions where user_id = uid and practiced_on between p_from and p_to),
      'sessions', (select count(*) from public.english_sessions where user_id = uid and practiced_on between p_from and p_to),
      'days', (select count(distinct practiced_on) from public.english_sessions where user_id = uid and practiced_on between p_from and p_to),
      'new_words', (select count(*) from public.english_vocab where user_id = uid and created_at::date between p_from and p_to))
  );
end;
$$;
revoke all on function public.get_period_stats(date, date) from public, anon;
grant execute on function public.get_period_stats(date, date) to authenticated;
