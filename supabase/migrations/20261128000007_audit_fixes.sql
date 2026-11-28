-- =====================================================================
-- VASYZZ LS · 0007 · Pre-Phase-2 audit fixes (additive, data-safe)
-- =====================================================================

-- 1. Keep extensions out of the exposed `public` schema (Supabase advisor
--    "extension_in_public"). Existing trigram indexes keep working: they
--    reference the operator class by OID, not by name.
create schema if not exists extensions;
alter extension pg_trgm set schema extensions;

-- 2. New accounts start with NO targets. Previously water/steps/sleep/
--    workouts were pre-filled, so the Overview showed goals the user never
--    chose. Every target is now set explicitly by the user in Ajustes.
--    Existing users are not touched.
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

  insert into public.user_targets (user_id)
  values (uid)
  on conflict (user_id) do nothing;

  insert into public.dashboard_widgets (user_id, widget_key, position)
  select uid, k, ord::smallint
  from unnest(array['nutrition', 'water', 'activity', 'training', 'weight', 'sleep',
                    'finance', 'tasks', 'habits', 'goals', 'business']) with ordinality as w(k, ord)
  on conflict do nothing;

  -- Structure only (names, no amounts): the categories and savings pots
  -- requested in the brief. All balances start at 0.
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

  insert into public.savings_goals (user_id, slug, name, icon, position)
  values
    (uid, 'bali-2027', 'Bali 2027', 'plane', 0),
    (uid, 'ahorro-personal', 'Ahorro personal', 'piggy-bank', 1),
    (uid, 'tecnologia', 'Tecnología', 'laptop', 2),
    (uid, 'capital-negocio', 'Capital de negocio', 'trending-up', 3)
  on conflict do nothing;

  return new;
end;
$$;
