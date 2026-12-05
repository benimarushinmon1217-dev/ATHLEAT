-- Scheduled sessions acquire their lineage through the authenticated startup RPC.
-- Keep date and skip controls available for unstarted plans.
revoke update (workout_id) on table public.workout_schedule from public, anon, authenticated;

create function athleat_private.start_scheduled_workout(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_routine_id uuid;
  v_today date;
  v_workout_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select (now() at time zone profile.timezone)::date
    into v_today
    from public.profiles as profile
    where profile.id = v_user_id and profile.onboarding_completed_at is not null
    for share;
  if not found then
    raise exception 'Complete onboarding first' using errcode = 'P0002';
  end if;

  select plan.routine_id
    into v_routine_id
    from public.workout_schedule as plan
    where plan.id = p_id and plan.user_id = v_user_id
      and plan.kind = 'workout' and not plan.skipped
      and plan.workout_id is null and plan.local_date <= v_today;
  if not found or v_routine_id is null then
    raise exception 'Scheduled workout is unavailable' using errcode = 'P0002';
  end if;

  -- Routine deletion locks the parent before updating schedule foreign keys.
  perform 1 from public.workout_routines as routine
    where routine.id = v_routine_id and routine.user_id = v_user_id
    for share;
  if not found then
    raise exception 'Scheduled workout is unavailable' using errcode = 'P0002';
  end if;

  -- Recheck after taking the locks. A move, skip, or start may have won the race.
  perform 1 from public.workout_schedule as plan
    where plan.id = p_id and plan.user_id = v_user_id
      and plan.routine_id = v_routine_id
      and plan.kind = 'workout' and not plan.skipped
      and plan.workout_id is null and plan.local_date <= v_today
    for update;
  if not found then
    raise exception 'Scheduled workout is unavailable' using errcode = 'P0002';
  end if;

  v_workout_id := public.start_workout_routine(v_routine_id);
  update public.workout_schedule
    set workout_id = v_workout_id
    where id = p_id and user_id = v_user_id and workout_id is null;
  if not found then
    raise exception 'Schedule could not be linked' using errcode = 'P0002';
  end if;
  return v_workout_id;
end;
$$;

revoke all on function athleat_private.start_scheduled_workout(uuid) from public, anon, authenticated;
grant execute on function athleat_private.start_scheduled_workout(uuid) to authenticated;

create or replace function public.start_scheduled_workout(p_id uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select athleat_private.start_scheduled_workout(p_id) $$;

revoke all on function public.start_scheduled_workout(uuid) from public, anon, authenticated;
grant execute on function public.start_scheduled_workout(uuid) to authenticated;
