create or replace function public.keep_completed_workout_recorded()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
  v_user_id uuid;
  v_workout_exercise_id uuid;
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

  if tg_op = 'INSERT' then
    v_user_id := new.user_id;
    v_workout_exercise_id := new.workout_exercise_id;
  else
    v_user_id := old.user_id;
    v_workout_exercise_id := old.workout_exercise_id;
  end if;

  select w.status into v_status
  from public.workout_exercises we
  join public.workouts w on w.id = we.workout_id and w.user_id = we.user_id
  where we.id = v_workout_exercise_id
    and we.user_id = v_user_id
  for update of w;

  if not found or v_status <> 'in_progress' then
    raise exception 'Sets can only be changed during an active workout';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists keep_completed_workout_recorded_before_write
  on public.workout_sets;
create trigger keep_completed_workout_recorded_before_write
  before insert or update or delete on public.workout_sets
  for each row execute function public.keep_completed_workout_recorded();
