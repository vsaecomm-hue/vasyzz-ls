-- Phase 4 · AI assistant
-- 1. Idempotent user messages (a retried request never stores the same message twice).
alter table public.ai_messages add column if not exists client_id uuid;
create unique index if not exists ai_messages_user_client_uidx
  on public.ai_messages (user_id, client_id) where client_id is not null;

-- 2. Usage counter for the per-user hourly limit (counts the caller's own
--    messages only; RLS applies because the function is SECURITY INVOKER).
create or replace function public.ai_usage_last_hour()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::int
  from public.ai_messages
  where user_id = (select auth.uid())
    and role = 'user'
    and created_at > now() - interval '1 hour';
$$;
revoke execute on function public.ai_usage_last_hour() from public, anon;
grant execute on function public.ai_usage_last_hour() to authenticated;
