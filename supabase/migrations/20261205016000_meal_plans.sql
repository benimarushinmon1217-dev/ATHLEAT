create table public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  planned_date date not null,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  recipe_servings integer not null check (recipe_servings between 1 and 1000),
  planned_servings numeric(10, 3) not null check (planned_servings between 0.001 and 1000),
  ingredients jsonb not null check (
    case when jsonb_typeof(ingredients) = 'array'
      then jsonb_array_length(ingredients) between 1 and 100
      else false
    end
  ),
  created_at timestamptz not null default now()
);

create index meal_plans_user_date_idx on public.meal_plans (user_id, planned_date, id);
alter table public.meal_plans enable row level security;
revoke all on table public.meal_plans from public, anon, authenticated;
grant select, insert, delete on table public.meal_plans to authenticated;
grant update (planned_servings, planned_date, meal_type) on table public.meal_plans to authenticated;

create policy "Users can read their own meal plans" on public.meal_plans
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can create their own meal plans" on public.meal_plans
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own meal plans" on public.meal_plans
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete their own meal plans" on public.meal_plans
  for delete to authenticated using ((select auth.uid()) = user_id);

create function public.log_meal_plan(p_plan_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_plan public.meal_plans%rowtype;
  v_timezone text;
  v_today date;
  v_logged_at timestamptz;
  v_count integer;
begin
  select timezone into strict v_timezone from public.profiles where id = v_user_id;
  v_today := (now() at time zone v_timezone)::date;

  delete from public.meal_plans
  where id = p_plan_id and user_id = v_user_id and planned_date <= v_today
  returning * into v_plan;
  if not found then
    raise exception 'No eligible meal plan' using errcode = 'P0002';
  end if;

  v_logged_at := case
    when v_plan.planned_date = v_today then now()
    else (v_plan.planned_date + time '12:00') at time zone v_timezone
  end;

  insert into public.food_logs (
    user_id, food_name_snapshot, brand_snapshot, source, data_type_snapshot,
    source_food_id, barcode, source_attribution, meal_type, serving_description,
    serving_size, serving_unit, nutrient_basis, basis_quantity, basis_unit,
    basis_calories, basis_protein_g, basis_carbohydrates_g, basis_fat_g,
    quantity, quantity_unit, logged_at, local_date, timezone,
    estimation_confidence, estimation_note
  )
  select
    v_user_id, food.food_name_snapshot, food.brand_snapshot, food.source, food.data_type_snapshot,
    food.source_food_id, food.barcode, food.source_attribution, v_plan.meal_type, food.serving_description,
    food.serving_size, food.serving_unit, food.nutrient_basis, food.basis_quantity, food.basis_unit,
    food.basis_calories, food.basis_protein_g, food.basis_carbohydrates_g, food.basis_fat_g,
    round(food.quantity * v_plan.planned_servings / v_plan.recipe_servings, 3),
    food.quantity_unit, v_logged_at, v_plan.planned_date, v_timezone,
    food.estimation_confidence, food.estimation_note
  from jsonb_populate_recordset(null::public.food_logs, v_plan.ingredients) as food;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.log_meal_plan(uuid) from public, anon, authenticated;
grant execute on function public.log_meal_plan(uuid) to authenticated;
