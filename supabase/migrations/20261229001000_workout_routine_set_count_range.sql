alter table public.workout_routine_exercises
  drop constraint if exists workout_routine_exercises_set_count_check;

alter table public.workout_routine_exercises
  add constraint workout_routine_exercises_set_count_check
  check (set_count between 1 and 16);
