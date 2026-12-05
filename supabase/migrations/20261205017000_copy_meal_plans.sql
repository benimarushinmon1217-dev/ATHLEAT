alter table public.meal_plans add column copied_from_plan_id uuid;

-- Preserve copy identity even when the source plan is edited, removed, or logged.
create unique index meal_plans_copy_identity_idx
  on public.meal_plans (user_id, planned_date, copied_from_plan_id)
  where copied_from_plan_id is not null;

create function public.copy_meal_plans(p_source_date date, p_target_date date)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date;
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'Sign in to copy planned meals' using errcode = '42501';
  end if;

  select (now() at time zone timezone)::date into strict v_today
    from public.profiles where id = v_user_id;

  if p_source_date is null or p_target_date is null or p_source_date = p_target_date
     or p_target_date < v_today or p_target_date > v_today + 365 then
    raise exception 'Choose a different destination within the next 365 days'
      using errcode = '22023';
  end if;

  insert into public.meal_plans (
    user_id, planned_date, meal_type, name, recipe_servings,
    planned_servings, ingredients, copied_from_plan_id
  )
  select
    v_user_id, p_target_date, source.meal_type, source.name, source.recipe_servings,
    source.planned_servings, source.ingredients, source.id
  from public.meal_plans as source
  where source.user_id = v_user_id and source.planned_date = p_source_date
  order by source.id
  on conflict (user_id, planned_date, copied_from_plan_id)
    where copied_from_plan_id is not null do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.copy_meal_plans(date, date) from public, anon, authenticated;
grant execute on function public.copy_meal_plans(date, date) to authenticated;
