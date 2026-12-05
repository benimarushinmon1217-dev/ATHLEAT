create table public.exercise_library (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text not null default '',
  primary_muscle text not null check (primary_muscle in (
    'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms',
    'quadriceps', 'hamstrings', 'glutes', 'calves', 'core'
  )),
  secondary_muscles text[] not null default '{}'
    check (secondary_muscles <@ array[
      'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms',
      'quadriceps', 'hamstrings', 'glutes', 'calves', 'core'
    ]::text[]),
  equipment text not null check (equipment in (
    'barbell', 'dumbbell', 'machine', 'cable', 'resistance_band', 'bodyweight'
  )),
  category text not null check (category in (
    'strength', 'hypertrophy', 'cardio', 'bodyweight', 'mobility'
  )),
  instructions text[] not null default '{}',
  default_measurement_type text not null check (default_measurement_type in (
    'reps_load', 'bodyweight_reps'
  )),
  created_at timestamptz not null default now()
);

alter table public.exercise_library enable row level security;
revoke all on table public.exercise_library from anon, public;
grant select on table public.exercise_library to authenticated;

create policy "Authenticated users can read the exercise library"
  on public.exercise_library for select
  to authenticated
  using (true);

insert into public.exercise_library (
  slug, name, description, primary_muscle, secondary_muscles,
  equipment, category, instructions, default_measurement_type
) values
  ('barbell-bench-press', 'Barbell bench press', 'Press a barbell from chest level while lying on a bench.', 'chest', array['triceps', 'shoulders'], 'barbell', 'strength', array['Set your grip evenly and keep your feet planted.', 'Lower the bar with control and press it upward.'], 'reps_load'),
  ('dumbbell-bench-press', 'Dumbbell bench press', 'Press dumbbells upward from chest level on a bench.', 'chest', array['triceps', 'shoulders'], 'dumbbell', 'hypertrophy', array['Keep both feet planted.', 'Lower the dumbbells under control and press upward.'], 'reps_load'),
  ('push-up', 'Push-up', 'Press your body away from the floor.', 'chest', array['triceps', 'core', 'shoulders'], 'bodyweight', 'bodyweight', array['Keep your body in a straight line.', 'Lower your chest toward the floor and press back up.'], 'bodyweight_reps'),
  ('cable-chest-fly', 'Cable chest fly', 'Bring cable handles together in front of the chest.', 'chest', array['shoulders'], 'cable', 'hypertrophy', array['Use a controlled range of motion.', 'Bring your hands together without locking the elbows.'], 'reps_load'),
  ('barbell-back-squat', 'Barbell back squat', 'Squat with a barbell supported across the upper back.', 'quadriceps', array['glutes', 'hamstrings', 'core'], 'barbell', 'strength', array['Brace your torso and keep your feet stable.', 'Bend at the hips and knees, then stand with control.'], 'reps_load'),
  ('goblet-squat', 'Goblet squat', 'Squat while holding a dumbbell or kettlebell at the chest.', 'quadriceps', array['glutes', 'core'], 'dumbbell', 'hypertrophy', array['Hold the weight close to your chest.', 'Squat between your hips and stand with control.'], 'reps_load'),
  ('leg-press', 'Leg press', 'Press a machine platform away using the legs.', 'quadriceps', array['glutes', 'hamstrings'], 'machine', 'strength', array['Set the seat and foot position comfortably.', 'Lower the platform under control and press without locking the knees.'], 'reps_load'),
  ('romanian-deadlift', 'Romanian deadlift', 'Hinge at the hips while lowering a barbell along the legs.', 'hamstrings', array['glutes', 'back'], 'barbell', 'strength', array['Keep the bar close to your legs.', 'Hinge at the hips and return to standing with control.'], 'reps_load'),
  ('hip-thrust', 'Hip thrust', 'Extend the hips against resistance with the upper back supported.', 'glutes', array['hamstrings', 'core'], 'barbell', 'hypertrophy', array['Position the upper back securely against a bench.', 'Drive through the feet and extend the hips with control.'], 'reps_load'),
  ('standing-calf-raise', 'Standing calf raise', 'Raise and lower the heels against resistance.', 'calves', array['quadriceps'], 'machine', 'hypertrophy', array['Use a stable stance.', 'Raise the heels, pause briefly, then lower under control.'], 'reps_load'),
  ('lat-pulldown', 'Lat pulldown', 'Pull a cable bar toward the upper chest.', 'back', array['biceps', 'forearms'], 'cable', 'hypertrophy', array['Sit tall and secure the thighs under the pad.', 'Pull toward the upper chest and return slowly.'], 'reps_load'),
  ('seated-cable-row', 'Seated cable row', 'Pull a cable handle toward the torso while seated.', 'back', array['biceps', 'forearms'], 'cable', 'strength', array['Sit tall with a stable torso.', 'Pull the handle toward the torso and extend the arms under control.'], 'reps_load'),
  ('one-arm-dumbbell-row', 'One-arm dumbbell row', 'Row a dumbbell toward the torso with one arm.', 'back', array['biceps', 'forearms'], 'dumbbell', 'hypertrophy', array['Support yourself with the free hand.', 'Pull the dumbbell toward the hip and lower slowly.'], 'reps_load'),
  ('band-pull-apart', 'Band pull-apart', 'Pull a resistance band apart at chest height.', 'shoulders', array['back'], 'resistance_band', 'mobility', array['Hold the band with arms extended.', 'Separate your hands while keeping the shoulders relaxed.'], 'bodyweight_reps'),
  ('overhead-press', 'Overhead press', 'Press a barbell from shoulder level to overhead.', 'shoulders', array['triceps', 'core'], 'barbell', 'strength', array['Stand with a stable stance and brace your torso.', 'Press overhead and lower the bar under control.'], 'reps_load'),
  ('lateral-raise', 'Dumbbell lateral raise', 'Raise dumbbells out to the sides.', 'shoulders', array['forearms'], 'dumbbell', 'hypertrophy', array['Keep a slight bend in the elbows.', 'Raise to a comfortable height and lower slowly.'], 'reps_load'),
  ('dumbbell-biceps-curl', 'Dumbbell biceps curl', 'Curl dumbbells toward the shoulders.', 'biceps', array['forearms'], 'dumbbell', 'hypertrophy', array['Keep the elbows near your sides.', 'Curl without swinging, then lower slowly.'], 'reps_load'),
  ('cable-triceps-pressdown', 'Cable triceps pressdown', 'Extend the elbows to press a cable attachment downward.', 'triceps', array['forearms'], 'cable', 'hypertrophy', array['Keep the upper arms near your sides.', 'Extend the elbows and return under control.'], 'reps_load'),
  ('plank', 'Plank', 'Hold a stable forearm or hand-supported position.', 'core', array['shoulders'], 'bodyweight', 'bodyweight', array['Keep the body aligned and brace the torso.', 'Stop the set when you choose to end the hold.'], 'bodyweight_reps'),
  ('dead-bug', 'Dead bug', 'Alternate controlled arm and leg movements while lying on your back.', 'core', array['shoulders'], 'bodyweight', 'mobility', array['Keep the lower back comfortably supported.', 'Move opposite arm and leg slowly, then alternate.'], 'bodyweight_reps'),
  ('dumbbell-wrist-curl', 'Dumbbell wrist curl', 'Flex the wrists while holding dumbbells.', 'forearms', array['biceps'], 'dumbbell', 'hypertrophy', array['Support your forearms comfortably.', 'Move through a controlled wrist range.'], 'reps_load'),
  ('band-face-pull', 'Band face pull', 'Pull a resistance band toward the face with elbows wide.', 'back', array['shoulders', 'biceps'], 'resistance_band', 'hypertrophy', array['Anchor the band securely.', 'Pull toward the face and return with control.'], 'bodyweight_reps'),
  ('reverse-lunge', 'Reverse lunge', 'Step backward and lower into a split stance.', 'quadriceps', array['glutes', 'hamstrings'], 'bodyweight', 'bodyweight', array['Step back to a comfortable distance.', 'Lower under control and return to standing.'], 'bodyweight_reps'),
  ('dumbbell-step-up', 'Dumbbell step-up', 'Step onto a stable platform while holding dumbbells.', 'quadriceps', array['glutes', 'calves'], 'dumbbell', 'strength', array['Use a stable platform at a comfortable height.', 'Step up under control and return to the floor.'], 'reps_load'),
  ('resistance-band-hamstring-curl', 'Resistance band hamstring curl', 'Flex the knee against a resistance band.', 'hamstrings', array['calves'], 'resistance_band', 'hypertrophy', array['Anchor the band securely.', 'Bend the knee against the band and return slowly.'], 'bodyweight_reps'),
  ('glute-bridge', 'Glute bridge', 'Lift the hips from the floor while lying on your back.', 'glutes', array['hamstrings', 'core'], 'bodyweight', 'bodyweight', array['Lie with feet planted and knees bent.', 'Lift the hips smoothly and lower under control.'], 'bodyweight_reps'),
  ('jumping-jack', 'Jumping jack', 'Perform repeated coordinated arm and leg movements.', 'calves', array['shoulders', 'quadriceps'], 'bodyweight', 'cardio', array['Move at a self-selected pace.', 'Land softly and use a low-impact step variation if preferred.'], 'bodyweight_reps'),
  ('bodyweight-squat', 'Bodyweight squat', 'Squat using bodyweight as resistance.', 'quadriceps', array['glutes', 'hamstrings', 'core'], 'bodyweight', 'bodyweight', array['Use a comfortable stance.', 'Lower under control and stand smoothly.'], 'bodyweight_reps');

create table public.custom_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  primary_muscle text not null check (primary_muscle in (
    'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms',
    'quadriceps', 'hamstrings', 'glutes', 'calves', 'core'
  )),
  secondary_muscles text[] not null default '{}'
    check (secondary_muscles <@ array[
      'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms',
      'quadriceps', 'hamstrings', 'glutes', 'calves', 'core'
    ]::text[]),
  equipment text not null check (equipment in (
    'barbell', 'dumbbell', 'machine', 'cable', 'resistance_band', 'bodyweight'
  )),
  category text not null check (category in (
    'strength', 'hypertrophy', 'cardio', 'bodyweight', 'mobility'
  )),
  instructions text[] not null default '{}',
  default_measurement_type text not null check (default_measurement_type in (
    'reps_load', 'bodyweight_reps'
  )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create unique index custom_exercises_user_name_idx
  on public.custom_exercises (user_id, lower(name));

alter table public.custom_exercises enable row level security;
revoke all on table public.custom_exercises from anon, public;
grant select, insert, update, delete on table public.custom_exercises to authenticated;

create policy "Users can read their own custom exercises"
  on public.custom_exercises for select
  to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own custom exercises"
  on public.custom_exercises for insert
  to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update their own custom exercises"
  on public.custom_exercises for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete their own custom exercises"
  on public.custom_exercises for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_custom_exercises_updated_at
  before update on public.custom_exercises
  for each row execute function public.set_updated_at();

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  notes text not null default '' check (char_length(notes) <= 2000),
  status text not null default 'in_progress'
    check (status in ('in_progress', 'completed')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  timezone text not null check (char_length(timezone) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  constraint workouts_completion_state check (
    (status = 'in_progress' and completed_at is null)
    or (status = 'completed' and completed_at is not null)
  ),
  constraint workouts_completion_after_start check (
    completed_at is null or completed_at >= started_at
  )
);

create unique index workouts_one_active_per_user_idx
  on public.workouts (user_id)
  where status = 'in_progress';
create index workouts_user_started_at_idx
  on public.workouts (user_id, started_at desc);
create index workouts_user_completed_at_idx
  on public.workouts (user_id, completed_at desc)
  where status = 'completed';

alter table public.workouts enable row level security;
revoke all on table public.workouts from anon, public;
grant select, insert, update, delete on table public.workouts to authenticated;
create policy "Users can read their own workouts"
  on public.workouts for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own workouts"
  on public.workouts for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update their own workouts"
  on public.workouts for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete their own workouts"
  on public.workouts for delete to authenticated
  using ((select auth.uid()) = user_id);

create function public.prepare_workout()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_profile_timezone text;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'in_progress' or new.completed_at is not null then
      raise exception 'Workouts must start as incomplete sessions';
    end if;
    select timezone into v_profile_timezone
    from public.profiles
    where id = new.user_id;
    if not found or new.timezone <> v_profile_timezone then
      raise exception 'Workout timezone must match the user profile';
    end if;
    if not exists (
      select 1 from pg_catalog.pg_timezone_names where name = new.timezone
    ) then
      raise exception 'A valid IANA timezone is required';
    end if;
    new.started_at := now();
  else
    if row(new.id, new.user_id, new.started_at, new.timezone, new.created_at)
       is distinct from
       row(old.id, old.user_id, old.started_at, old.timezone, old.created_at) then
      raise exception 'Workout ownership and start provenance are immutable';
    end if;
    if old.status = 'completed'
       and (new.status <> old.status or new.completed_at is distinct from old.completed_at) then
      raise exception 'A completed workout cannot be reopened or re-timed';
    end if;
    if old.status = 'in_progress' and new.status = 'completed' then
      if not exists (
        select 1
        from public.workout_exercises we
        join public.workout_sets ws
          on ws.workout_exercise_id = we.id and ws.user_id = we.user_id
        where we.workout_id = old.id
          and we.user_id = old.user_id
          and ws.completed
      ) then
        raise exception 'Complete at least one set before finishing a workout';
      end if;
      new.completed_at := now();
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger prepare_workout_before_write
  before insert or update on public.workouts
  for each row execute function public.prepare_workout();

create trigger set_workouts_updated_at
  before update on public.workouts
  for each row execute function public.set_updated_at();

create table public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  workout_id uuid not null,
  exercise_library_id uuid references public.exercise_library (id),
  custom_exercise_id uuid,
  exercise_name_snapshot text not null
    check (char_length(trim(exercise_name_snapshot)) between 1 and 120),
  primary_muscle_snapshot text not null check (primary_muscle_snapshot in (
    'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms',
    'quadriceps', 'hamstrings', 'glutes', 'calves', 'core'
  )),
  default_measurement_type_snapshot text not null check (
    default_measurement_type_snapshot in ('reps_load', 'bodyweight_reps')
  ),
  position integer not null check (position >= 0),
  created_at timestamptz not null default now(),
  unique (id, user_id),
  constraint workout_exercises_one_source check (
    (exercise_library_id is not null and custom_exercise_id is null)
    or (exercise_library_id is null and custom_exercise_id is not null)
  ),
  constraint workout_exercises_workout_position_key
    unique (workout_id, position) deferrable initially deferred,
  foreign key (workout_id, user_id)
    references public.workouts (id, user_id) on delete cascade,
  foreign key (custom_exercise_id, user_id)
    references public.custom_exercises (id, user_id) on delete restrict
);

create index workout_exercises_workout_idx
  on public.workout_exercises (workout_id, position);
create index workout_exercises_library_idx
  on public.workout_exercises (exercise_library_id)
  where exercise_library_id is not null;
create index workout_exercises_custom_idx
  on public.workout_exercises (user_id, custom_exercise_id)
  where custom_exercise_id is not null;

alter table public.workout_exercises enable row level security;
revoke all on table public.workout_exercises from anon, public;
grant select, insert, update, delete on table public.workout_exercises to authenticated;
create policy "Users can read their own workout exercises"
  on public.workout_exercises for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can add exercises to their own workouts"
  on public.workout_exercises for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.workouts w
      where w.id = workout_id and w.user_id = (select auth.uid())
        and w.status = 'in_progress'
    )
  );
create policy "Users can update their own workout exercises"
  on public.workout_exercises for update to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.workouts w
      where w.id = workout_id and w.user_id = (select auth.uid())
        and w.status = 'in_progress'
    )
  )
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.workouts w
      where w.id = workout_id and w.user_id = (select auth.uid())
        and w.status = 'in_progress'
    )
  );
create policy "Users can remove exercises from their own workouts"
  on public.workout_exercises for delete to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.workouts w
      where w.id = workout_id and w.user_id = (select auth.uid())
        and w.status = 'in_progress'
    )
  );

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  workout_exercise_id uuid not null,
  set_number integer not null check (set_number between 1 and 1000),
  repetitions integer not null check (repetitions between 1 and 1000),
  load_kg numeric(10, 3) check (load_kg is null or load_kg between 0 and 10000),
  set_type text not null default 'working'
    check (set_type in ('warm_up', 'working', 'drop', 'failure', 'amrap')),
  completed boolean not null default false,
  notes text not null default '' check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workout_sets_exercise_number_key
    unique (workout_exercise_id, set_number),
  foreign key (workout_exercise_id, user_id)
    references public.workout_exercises (id, user_id) on delete cascade
);

create index workout_sets_exercise_order_idx
  on public.workout_sets (workout_exercise_id, set_number);
create index workout_sets_user_completed_idx
  on public.workout_sets (user_id, completed, workout_exercise_id);

alter table public.workout_sets enable row level security;
revoke all on table public.workout_sets from anon, public;
grant select, insert, update, delete on table public.workout_sets to authenticated;
create policy "Users can read their own workout sets"
  on public.workout_sets for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own workout sets"
  on public.workout_sets for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.workout_exercises we
      join public.workouts w
        on w.id = we.workout_id and w.user_id = we.user_id
      where we.id = workout_exercise_id
        and we.user_id = (select auth.uid())
        and w.status = 'in_progress'
    )
  );
create policy "Users can update their own workout sets"
  on public.workout_sets for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete their own workout sets"
  on public.workout_sets for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_workout_sets_updated_at
  before update on public.workout_sets
  for each row execute function public.set_updated_at();

create function public.keep_completed_workout_recorded()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
  v_workout_id uuid;
  v_has_other_completed_set boolean;
begin
  if pg_catalog.pg_trigger_depth() > 1 then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if old.completed then
    select w.status, w.id into v_status, v_workout_id
    from public.workout_exercises we
    join public.workouts w on w.id = we.workout_id and w.user_id = we.user_id
    where we.id = old.workout_exercise_id
      and we.user_id = old.user_id;
    if v_status = 'completed'
       and (tg_op = 'DELETE' or not new.completed) then
      select exists (
        select 1
        from public.workout_sets ws
        join public.workout_exercises we
          on we.id = ws.workout_exercise_id and we.user_id = ws.user_id
        where ws.user_id = old.user_id
          and we.workout_id = v_workout_id
          and ws.completed
          and ws.id <> old.id
      ) into v_has_other_completed_set;
      if not v_has_other_completed_set then
        raise exception 'A completed workout must retain at least one completed set';
      end if;
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger keep_completed_workout_recorded_before_write
  before update or delete on public.workout_sets
  for each row execute function public.keep_completed_workout_recorded();

create function public.move_workout_exercise(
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

  set constraints workout_exercises_workout_position_key deferred;
  update public.workout_exercises
  set position = v_neighbor_position
  where id = p_exercise_id and user_id = (select auth.uid());
  update public.workout_exercises
  set position = v_current_position
  where id = v_neighbor_id and user_id = (select auth.uid());
  return true;
end;
$$;

revoke all on function public.move_workout_exercise(uuid, uuid, integer) from public, anon;
grant execute on function public.move_workout_exercise(uuid, uuid, integer) to authenticated;
