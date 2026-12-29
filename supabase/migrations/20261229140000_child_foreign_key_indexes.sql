create index if not exists food_logs_food_item_user_idx
  on public.food_logs (food_item_id, user_id)
  where food_item_id is not null;

create index if not exists workout_exercises_workout_user_idx
  on public.workout_exercises (workout_id, user_id);

create index if not exists workout_exercises_custom_user_idx
  on public.workout_exercises (custom_exercise_id, user_id)
  where custom_exercise_id is not null;

create index if not exists workout_sets_exercise_user_idx
  on public.workout_sets (workout_exercise_id, user_id);
