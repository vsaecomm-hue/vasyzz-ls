-- =====================================================================
-- VASYZZ LS · 0011 · Goals measured from real data (single source of truth)
-- =====================================================================

-- Progress of a goal: automatic metrics are computed from the user's own
-- records inside the goal's period; manual goals use current_value.
create or replace function public.goal_progress(g public.goals)
returns numeric
language sql
stable
security invoker
set search_path = ''
as $$
  select case g.metric
    when 'workouts' then (select count(*)::numeric from public.workouts w
                          where w.user_id = g.user_id and w.performed_on between g.period_start and g.period_end and w.status = 'done')
    when 'english_minutes' then (select coalesce(sum(minutes), 0)::numeric from public.english_sessions s
                          where s.user_id = g.user_id and s.practiced_on between g.period_start and g.period_end)
    when 'savings' then (select coalesce(sum(amount), 0) from public.savings_movements m
                          where m.user_id = g.user_id and m.occurred_on between g.period_start and g.period_end)
    when 'steps_total' then (select coalesce(sum(steps), 0)::numeric from public.activity_days a
                          where a.user_id = g.user_id and a.day between g.period_start and g.period_end)
    when 'tasks_done' then (select count(*)::numeric from public.tasks t
                          where t.user_id = g.user_id and t.status = 'done'
                            and t.completed_at::date between g.period_start and g.period_end)
    when 'cardio_minutes' then (select coalesce(sum(duration_min), 0) from public.cardio_sessions c
                          where c.user_id = g.user_id and c.day between g.period_start and g.period_end)
    else g.current_value
  end
$$;
revoke all on function public.goal_progress(public.goals) from public, anon;
grant execute on function public.goal_progress(public.goals) to authenticated;

create or replace view public.v_goals with (security_invoker = true) as
select g.id, g.user_id, g.title, g.period, g.period_start, g.period_end, g.area, g.target_value, g.unit,
       g.status, g.completed_at, g.metric, g.current_value, g.created_at,
       public.goal_progress(g) as progress
from public.goals g;
grant select on public.v_goals to authenticated;
revoke all on public.v_goals from anon;

-- Overview uses the same computed progress: the original function becomes the
-- base and the public entry point replaces its "goals" section.
alter function public.get_overview(date) rename to get_overview_base;
revoke all on function public.get_overview_base(date) from public, anon;
grant execute on function public.get_overview_base(date) to authenticated;

create function public.get_overview(p_day date)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  base jsonb;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  base := public.get_overview_base(p_day);
  return jsonb_set(base, '{goals}', jsonb_build_object(
    'active', (select count(*) from public.goals where user_id = uid and status = 'active' and period_end >= p_day),
    'items', (select coalesce(jsonb_agg(x order by x.period_end), '[]'::jsonb) from (
                select id, title, period, period_end, target_value, round(progress, 2) as current_value, unit
                from public.v_goals where user_id = uid and status = 'active' and period_end >= p_day
                order by period_end limit 5) x)));
end;
$$;

revoke all on function public.get_overview(date) from public, anon;
grant execute on function public.get_overview(date) to authenticated;
