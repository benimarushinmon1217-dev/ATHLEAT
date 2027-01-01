drop function public.save_workout_routine(uuid, text, jsonb);

create function public.save_workout_routine(
  p_id uuid,
  p_name text,
  p_exercises jsonb,
  p_expected_updated_at timestamptz
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_routine_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_exercises is null or jsonb_typeof(p_exercises) <> 'array'
     or jsonb_array_length(p_exercises) not between 1 and 16 then
    raise exception 'A routine needs between 1 and 16 exercises';
  end if;

  if p_id is null then
    if p_expected_updated_at is not null then
      raise exception 'A new routine cannot include an existing version';
    end if;
    insert into public.workout_routines (user_id, name)
      values (v_user_id, trim(p_name)) returning id into v_routine_id;
  else
    if p_expected_updated_at is null then
      raise exception 'An existing routine requires its displayed version';
    end if;
    update public.workout_routines set name = trim(p_name)
      where id = p_id
        and user_id = v_user_id
        and updated_at = p_expected_updated_at
      returning id into v_routine_id;
    if not found then
      raise exception 'Routine changed in another session' using errcode = '40001';
    end if;
    delete from public.workout_routine_exercises
      where routine_id = v_routine_id and user_id = v_user_id;
  end if;

  insert into public.workout_routine_exercises (
    user_id, routine_id, position, exercise_library_id, custom_exercise_id,
    set_count, repetitions, load_lb, rest_seconds
  )
  select v_user_id, v_routine_id, plan.position::integer,
    (plan.exercise ->> 'libraryId')::uuid, (plan.exercise ->> 'customId')::uuid,
    (plan.exercise ->> 'setCount')::integer, (plan.exercise ->> 'repetitions')::integer,
    (plan.exercise ->> 'loadLb')::numeric, (plan.exercise ->> 'restSeconds')::integer
  from jsonb_array_elements(p_exercises) with ordinality as plan(exercise, position);
  return v_routine_id;
end;
$$;

revoke all on function public.save_workout_routine(uuid, text, jsonb, timestamptz) from public, anon;
grant execute on function public.save_workout_routine(uuid, text, jsonb, timestamptz) to authenticated;
