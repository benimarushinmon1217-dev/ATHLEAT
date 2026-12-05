create table public.workout_routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index workout_routines_user_idx on public.workout_routines (user_id, updated_at desc);

create table public.workout_routine_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  routine_id uuid not null,
  exercise_library_id uuid references public.exercise_library (id),
  custom_exercise_id uuid,
  position integer not null check (position between 1 and 16),
  set_count integer not null check (set_count between 1 and 10),
  repetitions integer not null check (repetitions between 1 and 1000),
  load_lb numeric(10, 3) check (load_lb between 0 and 22046.226),
  rest_seconds integer not null check (rest_seconds between 15 and 600),
  check (num_nonnulls(exercise_library_id, custom_exercise_id) = 1),
  foreign key (routine_id, user_id) references public.workout_routines (id, user_id) on delete cascade,
  foreign key (custom_exercise_id, user_id) references public.custom_exercises (id, user_id),
  unique (routine_id, position),
  unique (routine_id, exercise_library_id),
  unique (routine_id, custom_exercise_id)
);
create index workout_routine_exercises_owner_idx on public.workout_routine_exercises (user_id, routine_id);

alter table public.workout_routines enable row level security;
alter table public.workout_routine_exercises enable row level security;
revoke all on public.workout_routines, public.workout_routine_exercises from public, anon;
grant select, insert, update, delete on public.workout_routines to authenticated;
grant select, insert, delete on public.workout_routine_exercises to authenticated;
create policy "Users manage their own routines" on public.workout_routines
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users manage their own routine exercises" on public.workout_routine_exercises
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create trigger set_workout_routines_updated_at before update on public.workout_routines
  for each row execute function public.set_updated_at();

alter table public.workout_exercises add column planned_rest_seconds integer
  check (planned_rest_seconds between 15 and 600);

create function public.save_workout_routine(p_id uuid, p_name text, p_exercises jsonb)
returns uuid language plpgsql security invoker set search_path = ''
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
    insert into public.workout_routines (user_id, name)
      values (v_user_id, trim(p_name)) returning id into v_routine_id;
  else
    update public.workout_routines set name = trim(p_name)
      where id = p_id and user_id = v_user_id returning id into v_routine_id;
    if not found then
      raise exception 'Routine unavailable';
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

create function public.start_workout_routine(p_id uuid)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_workout_id uuid;
  v_name text;
  v_timezone text;
  v_inserted integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  -- Lock the parent while reading its plan so application edits cannot interleave.
  select name into v_name from public.workout_routines
    where id = p_id and user_id = v_user_id for share;
  if not found then
    raise exception 'Routine unavailable';
  end if;

  select timezone into v_timezone from public.profiles
    where id = v_user_id and onboarding_completed_at is not null;
  if not found then
    raise exception 'Complete onboarding first';
  end if;

  insert into public.workouts (user_id, name, timezone)
    values (v_user_id, v_name, v_timezone) returning id into v_workout_id;

  insert into public.workout_exercises (
      user_id, workout_id, exercise_library_id, custom_exercise_id,
      exercise_name_snapshot, primary_muscle_snapshot, default_measurement_type_snapshot,
      position, planned_rest_seconds
    )
    select v_user_id, v_workout_id, plan.exercise_library_id, plan.custom_exercise_id,
      coalesce(library.name, custom.name), coalesce(library.primary_muscle, custom.primary_muscle),
      coalesce(library.default_measurement_type, custom.default_measurement_type),
      plan.position - 1, plan.rest_seconds
    from public.workout_routine_exercises plan
    left join public.exercise_library library on library.id = plan.exercise_library_id
    left join public.custom_exercises custom on custom.id = plan.custom_exercise_id and custom.user_id = v_user_id
    where plan.routine_id = p_id and plan.user_id = v_user_id;

  insert into public.workout_sets (user_id, workout_exercise_id, set_number, repetitions, load_lb)
  select v_user_id, exercise.id, series.set_number, plan.repetitions, plan.load_lb
  from public.workout_exercises exercise
  join public.workout_routine_exercises plan
    on plan.routine_id = p_id and plan.user_id = v_user_id and plan.position = exercise.position + 1
  cross join lateral generate_series(1, plan.set_count) as series(set_number)
  where exercise.workout_id = v_workout_id and exercise.user_id = v_user_id;

  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    raise exception 'Routine has no exercises';
  end if;
  return v_workout_id;
end;
$$;

revoke all on function public.save_workout_routine(uuid, text, jsonb) from public, anon;
revoke all on function public.start_workout_routine(uuid) from public, anon;
grant execute on function public.save_workout_routine(uuid, text, jsonb) to authenticated;
grant execute on function public.start_workout_routine(uuid) to authenticated;
