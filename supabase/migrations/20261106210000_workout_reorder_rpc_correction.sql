create or replace function public.move_workout_exercise(
  p_workout_id uuid,
  p_exercise_id uuid,
  p_direction integer
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_current_position integer;
  v_neighbor_id uuid;
  v_neighbor_position integer;
begin
  if p_direction not in (-1, 1) then
    raise exception 'Direction must be -1 or 1';
  end if;
  if not exists (
    select 1 from public.workouts
    where id = p_workout_id
      and user_id = (select auth.uid())
      and status = 'in_progress'
  ) then
    raise exception 'An active workout is required';
  end if;

  select position into v_current_position
  from public.workout_exercises
  where id = p_exercise_id
    and workout_id = p_workout_id
    and user_id = (select auth.uid())
  for update;
  if not found then return false; end if;

  select id, position into v_neighbor_id, v_neighbor_position
  from public.workout_exercises
  where workout_id = p_workout_id
    and user_id = (select auth.uid())
    and ((p_direction = -1 and position < v_current_position)
      or (p_direction = 1 and position > v_current_position))
  order by case when p_direction = -1 then position end desc,
           case when p_direction = 1 then position end asc
  limit 1
  for update;
  if not found then return false; end if;

  update public.workout_exercises
  set position = v_neighbor_position
  where id = p_exercise_id and user_id = (select auth.uid());
  update public.workout_exercises
  set position = v_current_position
  where id = v_neighbor_id and user_id = (select auth.uid());
  return true;
end;
$$;

revoke all on function public.move_workout_exercise(uuid, uuid, integer)
  from public, anon;
grant execute on function public.move_workout_exercise(uuid, uuid, integer)
  to authenticated;
