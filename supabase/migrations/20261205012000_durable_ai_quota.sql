create schema if not exists athleat_private;
revoke all on schema athleat_private from public, anon, authenticated;
grant usage on schema athleat_private to authenticated;

create table athleat_private.ai_quota_settings (
  singleton boolean primary key default true check (singleton),
  request_limit integer not null check (request_limit between 1 and 1000),
  window_seconds integer not null check (window_seconds between 1 and 86400)
);

insert into athleat_private.ai_quota_settings (request_limit, window_seconds)
values (10, 600);

create table athleat_private.ai_quota_windows (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reset_at timestamptz not null,
  request_count integer not null check (request_count > 0)
);

alter table athleat_private.ai_quota_settings enable row level security;
alter table athleat_private.ai_quota_windows enable row level security;
revoke all on athleat_private.ai_quota_settings, athleat_private.ai_quota_windows
  from public, anon, authenticated;

create function athleat_private.consume_ai_quota()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  checked_at timestamptz := statement_timestamp();
  quota athleat_private.ai_quota_settings%rowtype;
  next_reset timestamptz;
begin
  if caller is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into strict quota from athleat_private.ai_quota_settings where singleton;

  -- Row conflict handling serializes consumption for this user across instances.
  insert into athleat_private.ai_quota_windows as current_window
    (user_id, reset_at, request_count)
  values (caller, checked_at + make_interval(secs => quota.window_seconds), 1)
  on conflict (user_id) do update set
    reset_at = case when current_window.reset_at <= checked_at
      then excluded.reset_at else current_window.reset_at end,
    request_count = case when current_window.reset_at <= checked_at
      then 1 else current_window.request_count + 1 end
  where current_window.reset_at <= checked_at
    or current_window.request_count < quota.request_limit
  returning reset_at into next_reset;

  if found then
    return 0;
  end if;

  select reset_at into strict next_reset
    from athleat_private.ai_quota_windows where user_id = caller;
  return greatest(1, ceil(extract(epoch from next_reset - clock_timestamp()))::integer);
end;
$$;

revoke execute on function athleat_private.consume_ai_quota() from public, anon;
grant execute on function athleat_private.consume_ai_quota() to authenticated;

create function public.consume_ai_quota()
returns integer
language sql
security invoker
set search_path = ''
as $$ select athleat_private.consume_ai_quota() $$;

revoke execute on function public.consume_ai_quota() from public, anon;
grant execute on function public.consume_ai_quota() to authenticated;
