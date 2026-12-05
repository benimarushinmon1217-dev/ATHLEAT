alter table public.workout_exercises add column secondary_muscles_snapshot text[]
  check (secondary_muscles_snapshot <@ array[
    'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms',
    'quadriceps', 'hamstrings', 'glutes', 'calves', 'core'
  ]::text[]);

-- A null snapshot marks records created before this migration.
create function public.capture_secondary_muscles()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.secondary_muscles_snapshot is distinct from old.secondary_muscles_snapshot then
      raise exception 'Recorded secondary muscle attribution cannot be edited' using errcode = '23514';
    end if;
    return new;
  end if;

  if new.exercise_library_id is not null then
    select secondary_muscles into new.secondary_muscles_snapshot
      from public.exercise_library where id = new.exercise_library_id;
  else
    select secondary_muscles into new.secondary_muscles_snapshot
      from public.custom_exercises where id = new.custom_exercise_id and user_id = new.user_id;
  end if;
  return new;
end;
$$;

revoke execute on function public.capture_secondary_muscles() from public, anon, authenticated;

create trigger capture_secondary_muscles_before_insert
  before insert on public.workout_exercises
  for each row execute function public.capture_secondary_muscles();

create trigger preserve_secondary_muscles_before_update
  before update of secondary_muscles_snapshot on public.workout_exercises
  for each row execute function public.capture_secondary_muscles();
