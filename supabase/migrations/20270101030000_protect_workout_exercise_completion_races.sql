create function public.keep_workout_exercises_in_active_sessions()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_workout_id uuid;
  v_status text;
begin
  if pg_catalog.pg_trigger_depth() > 1 then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'UPDATE'
     and row(new.user_id, new.workout_id) is distinct from row(old.user_id, old.workout_id) then
    raise exception 'A workout exercise owner and workout are immutable';
  end if;

  if tg_op = 'INSERT' then
    v_user_id := new.user_id;
    v_workout_id := new.workout_id;
  else
    v_user_id := old.user_id;
    v_workout_id := old.workout_id;
  end if;

  select w.status into v_status
  from public.workouts w
  where w.id = v_workout_id and w.user_id = v_user_id
  for update of w;

  if not found or v_status <> 'in_progress' then
    raise exception 'Workout exercises can only be changed during an active workout';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger keep_workout_exercises_in_active_sessions_before_write
  before insert or update or delete on public.workout_exercises
  for each row execute function public.keep_workout_exercises_in_active_sessions();
