drop policy if exists "Users can update their own workout sets" on public.workout_sets;
drop policy if exists "Users can delete their own workout sets" on public.workout_sets;

create policy "Users can update their own active workout sets"
  on public.workout_sets for update to authenticated
  using (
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
  )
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

create policy "Users can delete their own active workout sets"
  on public.workout_sets for delete to authenticated
  using (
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
