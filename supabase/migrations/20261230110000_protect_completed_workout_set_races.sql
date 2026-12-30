create or replace function public.keep_completed_workout_recorded()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
begin
  if pg_catalog.pg_trigger_depth() > 1 then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'UPDATE'
     and row(new.user_id, new.workout_exercise_id)
       is distinct from row(old.user_id, old.workout_exercise_id) then
    raise exception 'A workout set owner and exercise are immutable';
  end if;

  select w.status into v_status
  from public.workout_exercises we
  join public.workouts w on w.id = we.workout_id and w.user_id = we.user_id
  where we.id = old.workout_exercise_id
    and we.user_id = old.user_id
  for update of w;

  if not found or v_status <> 'in_progress' then
    raise exception 'Sets can only be changed during an active workout';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
