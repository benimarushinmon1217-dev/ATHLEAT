create table public.workout_schedule (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null check (local_date between date '2000-01-01' and date '9999-12-31'),
  kind text not null check (kind in ('workout', 'rest')),
  routine_id uuid,
  routine_name text check (char_length(trim(routine_name)) between 1 and 120),
  skipped boolean not null default false,
  workout_id uuid unique,
  created_at timestamptz not null default now(),
  unique (user_id, local_date),
  foreign key (routine_id, user_id) references public.workout_routines (id, user_id) on delete set null (routine_id),
  foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete set null (workout_id),
  check (
    (kind = 'workout' and routine_name is not null and (not skipped or workout_id is null))
    or (kind = 'rest' and routine_id is null and routine_name is null and workout_id is null and not skipped)
  )
);

create index workout_schedule_routine_fk_idx on public.workout_schedule (routine_id, user_id)
  where routine_id is not null;

alter table public.workout_schedule enable row level security;
revoke all on public.workout_schedule from public, anon, authenticated;
grant select, delete on public.workout_schedule to authenticated;
grant insert (user_id, local_date, kind, routine_id, routine_name) on public.workout_schedule to authenticated;
grant update (local_date, skipped, workout_id) on public.workout_schedule to authenticated;

create policy "Read own training schedule"
  on public.workout_schedule for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Create own training schedule"
  on public.workout_schedule for insert to authenticated
  with check ((select auth.uid()) = user_id and (kind = 'rest' or routine_id is not null));
create policy "Update own unstarted training schedule"
  on public.workout_schedule for update to authenticated
  using ((select auth.uid()) = user_id and workout_id is null)
  with check ((select auth.uid()) = user_id);
create policy "Delete own unstarted training schedule"
  on public.workout_schedule for delete to authenticated
  using ((select auth.uid()) = user_id and workout_id is null);

create function public.start_scheduled_workout(p_id uuid)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_routine_id uuid;
  v_local_date date;
  v_today date;
  v_workout_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select (now() at time zone timezone)::date into v_today
    from public.profiles where id = v_user_id and onboarding_completed_at is not null;
  if not found then
    raise exception 'Complete onboarding first';
  end if;

  select routine_id, local_date into v_routine_id, v_local_date
    from public.workout_schedule
    where id = p_id and user_id = v_user_id and kind = 'workout'
      and not skipped and workout_id is null
    for update;
  if not found or v_routine_id is null or v_local_date > v_today then
    raise exception 'Scheduled workout is unavailable';
  end if;

  v_workout_id := public.start_workout_routine(v_routine_id);
  update public.workout_schedule
    set workout_id = v_workout_id
    where id = p_id and user_id = v_user_id;
  if not found then
    raise exception 'Schedule could not be linked';
  end if;
  return v_workout_id;
end;
$$;

revoke all on function public.start_scheduled_workout(uuid) from public, anon;
grant execute on function public.start_scheduled_workout(uuid) to authenticated;
