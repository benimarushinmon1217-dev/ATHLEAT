create function public.copy_meal_plan_week(p_source_week_start date, p_target_week_start date)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date;
  v_count integer := 0;
begin
  if v_user_id is null then
    raise exception 'Sign in to copy planned meals' using errcode = '42501';
  end if;

  select (now() at time zone timezone)::date into strict v_today
    from public.profiles where id = v_user_id;

  if p_source_week_start is null or p_target_week_start is null
     or p_source_week_start = p_target_week_start
     or extract(isodow from p_source_week_start) <> 1
     or extract(isodow from p_target_week_start) <> 1
     or p_target_week_start < v_today or p_target_week_start + 6 > v_today + 365 then
    raise exception 'Choose a different full planning week within the next 365 days'
      using errcode = '22023';
  end if;

  for day_offset in 0..6 loop
    v_count := v_count + public.copy_meal_plans(
      p_source_week_start + day_offset,
      p_target_week_start + day_offset
    );
  end loop;
  return v_count;
end;
$$;

revoke all on function public.copy_meal_plan_week(date, date) from public, anon, authenticated;
grant execute on function public.copy_meal_plan_week(date, date) to authenticated;
