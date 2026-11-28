-- =====================================================================
-- VASYZZ LS · 0008 · Phase 2 — Nutrition engine + FK index audit
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Index every foreign key (RLS filters + ON DELETE CASCADE speed)
-- ---------------------------------------------------------------------
create index if not exists food_entries_food_idx        on public.food_entries (food_id) where food_id is not null;
create index if not exists saved_meals_user_idx         on public.saved_meals (user_id);
create index if not exists saved_meal_items_user_idx    on public.saved_meal_items (user_id);
create index if not exists saved_meal_items_meal_idx    on public.saved_meal_items (saved_meal_id, position);
create index if not exists saved_meal_items_food_idx    on public.saved_meal_items (food_id) where food_id is not null;
create index if not exists supplements_user_idx         on public.supplements (user_id);
create index if not exists supplement_logs_supp_idx     on public.supplement_logs (supplement_id);
create index if not exists routines_user_idx            on public.routines (user_id, position);
create index if not exists routine_exercises_user_idx   on public.routine_exercises (user_id);
create index if not exists routine_exercises_ex_idx     on public.routine_exercises (exercise_id);
create index if not exists workouts_routine_idx         on public.workouts (routine_id) where routine_id is not null;
create index if not exists workout_sets_ex_only_idx     on public.workout_sets (exercise_id);
create index if not exists subscriptions_user_idx       on public.subscriptions (user_id);
create index if not exists subscriptions_category_idx   on public.subscriptions (category_id) where category_id is not null;
create index if not exists transactions_category_idx    on public.transactions (category_id) where category_id is not null;
create index if not exists transactions_subscription_idx on public.transactions (subscription_id) where subscription_id is not null;
create index if not exists biz_suppliers_user_idx       on public.biz_suppliers (user_id);
create index if not exists biz_products_supplier_idx    on public.biz_products (supplier_id) where supplier_id is not null;
create index if not exists biz_order_items_user_idx     on public.biz_order_items (user_id);
create index if not exists biz_order_items_order_idx    on public.biz_order_items (order_id);
create index if not exists biz_order_items_product_idx  on public.biz_order_items (product_id) where product_id is not null;
create index if not exists biz_campaigns_user_idx       on public.biz_campaigns (user_id);
create index if not exists biz_campaigns_product_idx    on public.biz_campaigns (product_id) where product_id is not null;
create index if not exists biz_ad_spend_campaign_idx    on public.biz_ad_spend (campaign_id) where campaign_id is not null;
create index if not exists tasks_goal_idx               on public.tasks (goal_id) where goal_id is not null;
create index if not exists habits_user_idx              on public.habits (user_id, position);
create index if not exists english_journal_user_idx     on public.english_journal (user_id, entry_on desc);
create index if not exists ai_conversations_user_idx    on public.ai_conversations (user_id, updated_at desc);
create index if not exists ai_messages_user_idx         on public.ai_messages (user_id);

-- ---------------------------------------------------------------------
-- 2. Reference food table (read-only, shared). Average values per 100 g
--    from USDA FoodData Central. Always shown to the user as an
--    ESTIMATION with its source; copied into the personal base on use.
-- ---------------------------------------------------------------------
create extension if not exists unaccent schema extensions;

create table if not exists public.reference_foods (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  aliases     text[] not null default '{}',
  state       public.food_state not null default 'na',
  kcal_100    numeric(7,2) not null check (kcal_100 between 0 and 1000),
  protein_100 numeric(6,2) not null check (protein_100 between 0 and 100),
  carbs_100   numeric(6,2) not null check (carbs_100 between 0 and 100),
  fat_100     numeric(6,2) not null check (fat_100 between 0 and 100),
  unit_label  text,
  unit_grams  numeric(7,2) check (unit_grams > 0),
  source      text not null default 'USDA FoodData Central (valores medios)'
);
alter table public.reference_foods enable row level security;
alter table public.reference_foods force row level security;
create policy reference_foods_read on public.reference_foods for select to authenticated using (true);
revoke all on public.reference_foods from anon;
grant select on public.reference_foods to authenticated;

insert into public.reference_foods (name, aliases, state, kcal_100, protein_100, carbs_100, fat_100, unit_label, unit_grams) values
  ('Arroz blanco', '{arroz}', 'raw', 365, 7.1, 80, 0.7, null, null),
  ('Arroz blanco cocido', '{arroz cocido,arroz hervido}', 'cooked', 130, 2.7, 28.2, 0.3, null, null),
  ('Arroz integral', '{arroz integral}', 'raw', 370, 7.9, 77.2, 2.9, null, null),
  ('Arroz integral cocido', '{arroz integral cocido}', 'cooked', 123, 2.7, 25.6, 1.0, null, null),
  ('Pasta', '{macarrones,espaguetis,spaghetti,fideos}', 'raw', 371, 13, 75, 1.5, null, null),
  ('Pasta cocida', '{macarrones cocidos,espaguetis cocidos}', 'cooked', 158, 5.8, 31, 0.9, null, null),
  ('Copos de avena', '{avena}', 'raw', 389, 16.9, 66.3, 6.9, null, null),
  ('Pan blanco', '{pan,barra de pan}', 'na', 265, 9, 49, 3.2, 'rebanada', 30),
  ('Pan integral', '{pan de molde integral}', 'na', 247, 13, 41, 3.4, 'rebanada', 30),
  ('Patata', '{patatas}', 'raw', 77, 2, 17, 0.1, null, null),
  ('Patata cocida', '{patata hervida,patatas cocidas}', 'cooked', 87, 1.9, 20, 0.1, null, null),
  ('Boniato', '{batata}', 'raw', 86, 1.6, 20.1, 0.1, null, null),
  ('Boniato asado', '{batata asada,boniato cocido}', 'cooked', 90, 2, 20.7, 0.2, null, null),
  ('Quinoa', '{quinua}', 'raw', 368, 14.1, 64.2, 6.1, null, null),
  ('Quinoa cocida', '{quinua cocida}', 'cooked', 120, 4.4, 21.3, 1.9, null, null),
  ('Lentejas', '{lenteja}', 'raw', 352, 24.6, 63.4, 1.1, null, null),
  ('Lentejas cocidas', '{lentejas hervidas}', 'cooked', 116, 9, 20.1, 0.4, null, null),
  ('Garbanzos', '{garbanzo}', 'raw', 364, 19.3, 60.7, 6, null, null),
  ('Garbanzos cocidos', '{garbanzos de bote}', 'cooked', 164, 8.9, 27.4, 2.6, null, null),
  ('Pechuga de pollo', '{pollo,pechuga}', 'raw', 120, 22.5, 0, 2.6, null, null),
  ('Pechuga de pollo a la plancha', '{pollo cocinado,pollo a la plancha,pechuga cocinada}', 'cooked', 165, 31, 0, 3.6, null, null),
  ('Muslo de pollo sin piel', '{contramuslo,muslo de pollo}', 'raw', 121, 19.7, 0, 4.1, null, null),
  ('Pechuga de pavo', '{pavo}', 'raw', 114, 23.7, 0, 1.5, null, null),
  ('Ternera magra', '{ternera,filete de ternera}', 'raw', 137, 21.4, 0, 5, null, null),
  ('Carne picada de ternera (10% grasa)', '{carne picada,picada}', 'raw', 176, 20, 0, 10, null, null),
  ('Lomo de cerdo', '{cerdo,lomo}', 'raw', 143, 21, 0, 6.3, null, null),
  ('Salmón', '{salmon}', 'raw', 208, 20.4, 0, 13.4, null, null),
  ('Salmón cocinado', '{salmon a la plancha,salmon al horno}', 'cooked', 206, 22.1, 0, 12.4, null, null),
  ('Atún al natural (lata)', '{atun,atun al natural,lata de atun}', 'na', 116, 25.5, 0, 0.8, 'lata escurrida', 56),
  ('Atún en aceite escurrido (lata)', '{atun en aceite}', 'na', 198, 29.1, 0, 8.2, 'lata escurrida', 56),
  ('Merluza', '{pescado blanco}', 'raw', 82, 17.8, 0, 1.2, null, null),
  ('Gambas', '{langostinos}', 'raw', 85, 20.1, 0, 0.5, null, null),
  ('Huevo', '{huevos,huevo entero}', 'na', 143, 12.6, 0.7, 9.5, 'huevo', 55),
  ('Clara de huevo', '{claras}', 'na', 52, 10.9, 0.7, 0.2, 'clara', 33),
  ('Leche entera', '{leche}', 'na', 61, 3.2, 4.8, 3.3, 'vaso', 250),
  ('Leche semidesnatada', '{leche semi}', 'na', 46, 3.3, 4.8, 1.6, 'vaso', 250),
  ('Leche desnatada', '{}', 'na', 34, 3.4, 5, 0.1, 'vaso', 250),
  ('Yogur natural', '{yogur}', 'na', 61, 3.5, 4.7, 3.3, 'yogur', 125),
  ('Yogur griego natural', '{griego}', 'na', 97, 9, 4, 5, 'yogur', 125),
  ('Skyr natural', '{skyr,queso batido}', 'na', 63, 11, 4, 0.2, 'tarrina', 150),
  ('Queso mozzarella', '{mozzarella}', 'na', 280, 28, 3.1, 17, null, null),
  ('Queso curado', '{queso}', 'na', 390, 26, 0.5, 32, 'loncha', 20),
  ('Proteína whey (genérica)', '{whey,proteina,batido de proteina}', 'na', 400, 80, 8, 6, 'scoop', 30),
  ('Plátano', '{platano,banana}', 'na', 89, 1.1, 22.8, 0.3, 'plátano', 120),
  ('Manzana', '{manzanas}', 'na', 52, 0.3, 13.8, 0.2, 'manzana', 180),
  ('Naranja', '{naranjas}', 'na', 47, 0.9, 11.8, 0.1, 'naranja', 150),
  ('Fresas', '{fresa}', 'na', 32, 0.7, 7.7, 0.3, null, null),
  ('Arándanos', '{arandanos}', 'na', 57, 0.7, 14.5, 0.3, null, null),
  ('Aguacate', '{palta}', 'na', 160, 2, 8.5, 14.7, 'aguacate', 140),
  ('Tomate', '{tomates}', 'na', 18, 0.9, 3.9, 0.2, 'tomate', 120),
  ('Lechuga', '{ensalada verde}', 'na', 15, 1.4, 2.9, 0.2, null, null),
  ('Brócoli', '{brocoli}', 'na', 34, 2.8, 6.6, 0.4, null, null),
  ('Espinacas', '{espinaca}', 'na', 23, 2.9, 3.6, 0.4, null, null),
  ('Zanahoria', '{zanahorias}', 'na', 41, 0.9, 9.6, 0.2, 'zanahoria', 70),
  ('Cebolla', '{cebollas}', 'na', 40, 1.1, 9.3, 0.1, null, null),
  ('Pimiento rojo', '{pimiento}', 'na', 31, 1, 6, 0.3, null, null),
  ('Aceite de oliva', '{aceite,aove}', 'na', 884, 0, 0, 100, 'cucharada', 13.5),
  ('Mantequilla de cacahuete', '{crema de cacahuete}', 'na', 588, 25, 20, 50, 'cucharada', 16),
  ('Almendras', '{almendra}', 'na', 579, 21.2, 21.6, 49.9, null, null),
  ('Nueces', '{nuez}', 'na', 654, 15.2, 13.7, 65.2, null, null),
  ('Chocolate negro 70-85%', '{chocolate negro,chocolate}', 'na', 598, 7.8, 45.9, 42.6, 'onza', 10),
  ('Miel', '{}', 'na', 304, 0.3, 82.4, 0, 'cucharada', 21),
  ('Azúcar', '{azucar}', 'na', 387, 0, 100, 0, 'cucharadita', 4),
  ('Hummus', '{humus}', 'na', 166, 7.9, 14.3, 9.6, null, null)
on conflict (name) do nothing;

-- ---------------------------------------------------------------------
-- 3. Personal foods: link to the reference row they came from, so the
--    same reference food is only copied once per user.
-- ---------------------------------------------------------------------
alter type public.data_source add value if not exists 'reference';
alter table public.foods add column if not exists reference_id uuid references public.reference_foods (id) on delete set null;
create unique index if not exists foods_user_reference_uq on public.foods (user_id, reference_id) where reference_id is not null;
alter table public.food_entries add column if not exists unit_label text check (char_length(unit_label) <= 40);
alter table public.saved_meal_items add column if not exists unit_label text check (char_length(unit_label) <= 40);

-- Usage counters drive "Recientes" / "Más usados".
create or replace function private.bump_food_usage()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.food_id is not null then
    update public.foods
       set times_used = times_used + 1, last_used_at = now()
     where id = new.food_id and user_id = new.user_id;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_bump_food_usage on public.food_entries;
create trigger trg_bump_food_usage after insert on public.food_entries
  for each row execute function private.bump_food_usage();

-- ---------------------------------------------------------------------
-- 4. search_foods: personal base + reference, accent/typo tolerant.
--    SECURITY INVOKER → RLS limits personal rows to the caller.
-- ---------------------------------------------------------------------
create or replace function public.norm_text(t text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$ select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(t, ''))) $$;

create or replace function public.search_foods(p_query text, p_limit int default 20)
returns table (
  origin text, id uuid, name text, brand text, state public.food_state,
  kcal_100 numeric, protein_100 numeric, carbs_100 numeric, fat_100 numeric,
  unit_label text, unit_grams numeric, barcode text, is_favorite boolean,
  times_used int, source text, score real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (select public.norm_text(trim(p_query)) as t)
  select * from (
    select 'mine'::text, f.id, f.name, f.brand, f.state, f.kcal_100, f.protein_100, f.carbs_100, f.fat_100,
           f.unit_label, f.unit_grams, f.barcode, f.is_favorite, f.times_used, f.source::text,
           (greatest(extensions.similarity(public.norm_text(f.name), q.t),
                     case when public.norm_text(f.name) like '%' || q.t || '%' then 0.6 else 0 end)
            + 0.25 + least(f.times_used, 20) * 0.01)::real
    from public.foods f, q
    where f.user_id = (select auth.uid())
      and (public.norm_text(f.name) like '%' || q.t || '%'
           or extensions.similarity(public.norm_text(f.name), q.t) > 0.3)
    union all
    select 'reference', r.id, r.name, null, r.state, r.kcal_100, r.protein_100, r.carbs_100, r.fat_100,
           r.unit_label, r.unit_grams, null, false, 0, r.source,
           greatest(
             extensions.similarity(public.norm_text(r.name), q.t),
             (select coalesce(max(extensions.similarity(public.norm_text(a), q.t)), 0) from unnest(r.aliases) a),
             case when public.norm_text(r.name) like '%' || q.t || '%' then 0.6 else 0 end,
             case when exists (select 1 from unnest(r.aliases) a where public.norm_text(a) = q.t) then 0.9 else 0 end
           )::real
    from public.reference_foods r, q
    where not exists (select 1 from public.foods f where f.user_id = (select auth.uid()) and f.reference_id = r.id)
  ) s(origin, id, name, brand, state, kcal_100, protein_100, carbs_100, fat_100, unit_label, unit_grams, barcode, is_favorite, times_used, source, score)
  where s.score > 0.3
  order by s.score desc, s.name
  limit least(greatest(p_limit, 1), 50);
$$;
revoke all on function public.search_foods(text, int) from public, anon;
grant execute on function public.search_foods(text, int) to authenticated;
revoke all on function public.norm_text(text) from anon;

-- ---------------------------------------------------------------------
-- 5. Idempotent multi-row logging (saved meal / repeat a meal).
--    Each copied row gets client_id = md5(base_id || position), so a
--    retried request never duplicates entries.
-- ---------------------------------------------------------------------
create or replace function public.log_saved_meal(p_saved_meal_id uuid, p_day date, p_meal public.meal_type, p_client_id uuid)
returns int
language sql
security invoker
set search_path = ''
as $$
  with ins as (
    insert into public.food_entries (user_id, client_id, eaten_on, meal, food_id, name, state, quantity, unit, unit_label, grams, kcal, protein_g, carbs_g, fat_g, source)
    select i.user_id, md5(p_client_id::text || i.position || i.id)::uuid, p_day, p_meal, i.food_id, i.name, i.state,
           i.quantity, i.unit, i.unit_label, i.grams, i.kcal, i.protein_g, i.carbs_g, i.fat_g, 'manual'
    from public.saved_meal_items i
    where i.saved_meal_id = p_saved_meal_id and i.user_id = (select auth.uid())
    on conflict (user_id, client_id) do nothing
    returning 1
  )
  select count(*)::int from ins;
$$;

create or replace function public.copy_meal(p_from_day date, p_from_meal public.meal_type, p_to_day date, p_to_meal public.meal_type, p_client_id uuid)
returns int
language sql
security invoker
set search_path = ''
as $$
  with ins as (
    insert into public.food_entries (user_id, client_id, eaten_on, meal, food_id, name, state, quantity, unit, unit_label, grams, kcal, protein_g, carbs_g, fat_g, source)
    select e.user_id, md5(p_client_id::text || e.id)::uuid, p_to_day, p_to_meal, e.food_id, e.name, e.state,
           e.quantity, e.unit, e.unit_label, e.grams, e.kcal, e.protein_g, e.carbs_g, e.fat_g, e.source
    from public.food_entries e
    where e.user_id = (select auth.uid()) and e.eaten_on = p_from_day and e.meal = p_from_meal
    on conflict (user_id, client_id) do nothing
    returning 1
  )
  select count(*)::int from ins;
$$;

-- Saves a day's meal as a reusable "favourite meal".
create or replace function public.save_meal_from_day(p_day date, p_meal public.meal_type, p_name text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_id uuid;
begin
  if not exists (select 1 from public.food_entries where user_id = (select auth.uid()) and eaten_on = p_day and meal = p_meal) then
    raise exception 'empty_meal' using errcode = 'P0002';
  end if;
  insert into public.saved_meals (user_id, name, meal) values ((select auth.uid()), p_name, p_meal) returning id into new_id;
  insert into public.saved_meal_items (user_id, saved_meal_id, food_id, name, state, quantity, unit, unit_label, grams, kcal, protein_g, carbs_g, fat_g, position)
  select e.user_id, new_id, e.food_id, e.name, e.state, e.quantity, e.unit, e.unit_label, e.grams, e.kcal, e.protein_g, e.carbs_g, e.fat_g,
         (row_number() over (order by e.created_at))::smallint
  from public.food_entries e
  where e.user_id = (select auth.uid()) and e.eaten_on = p_day and e.meal = p_meal;
  return new_id;
end;
$$;

revoke all on function public.log_saved_meal(uuid, date, public.meal_type, uuid) from public, anon;
revoke all on function public.copy_meal(date, public.meal_type, date, public.meal_type, uuid) from public, anon;
revoke all on function public.save_meal_from_day(date, public.meal_type, text) from public, anon;
grant execute on function public.log_saved_meal(uuid, date, public.meal_type, uuid) to authenticated;
grant execute on function public.copy_meal(date, public.meal_type, date, public.meal_type, uuid) to authenticated;
grant execute on function public.save_meal_from_day(date, public.meal_type, text) to authenticated;
