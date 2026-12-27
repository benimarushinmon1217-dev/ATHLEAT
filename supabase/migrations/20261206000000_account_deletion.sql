create table public.account_deletion_requests (
  user_id uuid primary key references auth.users (id) on delete cascade,
  requested_at timestamptz not null default now(),
  delete_after timestamptz not null default (now() + interval '7 days'),
  check (delete_after > requested_at)
);
create index account_deletion_requests_due_idx
  on public.account_deletion_requests (delete_after, user_id);

alter table public.account_deletion_requests enable row level security;
revoke all on table public.account_deletion_requests from public, anon, authenticated;
grant select on table public.account_deletion_requests to authenticated;
create policy "Users can read their own account deletion request"
  on public.account_deletion_requests for select to authenticated
  using ((select auth.uid()) = user_id);

create function public.request_account_deletion()
returns table (requested_at timestamptz, delete_after timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  insert into public.account_deletion_requests (user_id)
    values (v_user_id)
    on conflict (user_id) do nothing;

  return query
    select request.requested_at, request.delete_after
      from public.account_deletion_requests as request
      where request.user_id = v_user_id;
end;
$$;

revoke all on function public.request_account_deletion() from public, anon, authenticated;
grant execute on function public.request_account_deletion() to authenticated;

create function public.cancel_account_deletion()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  delete from public.account_deletion_requests as request
    where request.user_id = v_user_id
      and request.delete_after > clock_timestamp();
  return found;
end;
$$;

revoke all on function public.cancel_account_deletion() from public, anon, authenticated;
grant execute on function public.cancel_account_deletion() to authenticated;

create function public.purge_due_account_deletions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request record;
  v_purged integer := 0;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;

  for v_request in
    select request.user_id
      from public.account_deletion_requests as request
      where request.delete_after <= clock_timestamp()
      order by request.delete_after, request.user_id
      limit 50
      for update of request skip locked
  loop
    delete from public.workout_routine_exercises as routine_exercise
      where routine_exercise.user_id = v_request.user_id;
    delete from public.workout_exercises as workout_exercise
      where workout_exercise.user_id = v_request.user_id;
    delete from public.custom_exercises as custom_exercise
      where custom_exercise.user_id = v_request.user_id;
    delete from auth.users as auth_user
      where auth_user.id = v_request.user_id;

    if found then
      v_purged := v_purged + 1;
    end if;
  end loop;

  return v_purged;
end;
$$;

revoke all on function public.purge_due_account_deletions() from public, anon, authenticated;
grant execute on function public.purge_due_account_deletions() to service_role;
