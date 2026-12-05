alter table public.body_measurements
  add column check_in_id uuid,
  add column check_in_date date,
  add column notes text not null default '';

alter table public.body_measurements
  add constraint body_measurements_check_in_metadata
    check (
      (check_in_id is null and check_in_date is null and notes = '')
      or (check_in_id is not null and check_in_date is not null)
    ),
  add constraint body_measurements_notes_length
    check (char_length(notes) <= 500);

create unique index body_measurements_check_in_type_idx
  on public.body_measurements (user_id, check_in_id, measurement_type)
  where check_in_id is not null;

create unique index body_measurements_check_in_date_idx
  on public.body_measurements (user_id, check_in_date)
  where check_in_id is not null and measurement_type = 'weight';

create index body_measurements_check_in_history_idx
  on public.body_measurements (user_id, check_in_date desc)
  where check_in_id is not null;

create or replace function public.create_body_progress_checkin(
  p_local_date date,
  p_timezone text,
  p_weight_kg numeric,
  p_waist_cm numeric,
  p_body_fat_percent numeric,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_check_in_id uuid := gen_random_uuid();
  v_measured_at timestamptz;
begin
  if v_user_id is null then
    raise exception 'Authentication is required';
  end if;
  if p_local_date is null
     or p_timezone is null
     or not exists (
       select 1 from pg_catalog.pg_timezone_names where name = p_timezone
     )
     or p_local_date > (now() at time zone p_timezone)::date
     or p_weight_kg is null or p_weight_kg not between 30 and 350
     or (p_waist_cm is not null and p_waist_cm not between 30 and 250)
     or (p_body_fat_percent is not null and p_body_fat_percent not between 2 and 75)
     or p_notes is null or char_length(p_notes) > 500 then
    raise exception 'Check-in values are invalid';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text || p_local_date::text, 0)
  );
  if exists (
    select 1
    from public.body_measurements bm
    where bm.user_id = v_user_id
      and bm.measurement_type = 'weight'
      and (
        bm.check_in_date = p_local_date
        or (
          bm.check_in_date is null
          and (bm.measured_at at time zone p_timezone)::date = p_local_date
        )
      )
  ) then
    raise exception using
      errcode = '23505',
      message = 'A check-in already exists for this date';
  end if;

  v_measured_at := (p_local_date::timestamp + interval '12 hours')
    at time zone p_timezone;

  insert into public.body_measurements (
    user_id, measurement_type, value, unit, measured_at,
    check_in_id, check_in_date, notes
  ) values (
    v_user_id, 'weight', round(p_weight_kg, 3), 'kg', v_measured_at,
    v_check_in_id, p_local_date, p_notes
  );
  if p_waist_cm is not null then
    insert into public.body_measurements (
      user_id, measurement_type, value, unit, measured_at,
      check_in_id, check_in_date, notes
    ) values (
      v_user_id, 'waist', round(p_waist_cm, 3), 'cm', v_measured_at,
      v_check_in_id, p_local_date, p_notes
    );
  end if;
  if p_body_fat_percent is not null then
    insert into public.body_measurements (
      user_id, measurement_type, value, unit, measured_at,
      check_in_id, check_in_date, notes
    ) values (
      v_user_id, 'body_fat', round(p_body_fat_percent, 3), 'percent',
      v_measured_at, v_check_in_id, p_local_date, p_notes
    );
  end if;
  return v_check_in_id;
end;
$$;

create or replace function public.update_body_progress_checkin(
  p_check_in_id uuid,
  p_local_date date,
  p_timezone text,
  p_weight_kg numeric,
  p_waist_cm numeric,
  p_body_fat_percent numeric,
  p_notes text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_old_date date;
  v_measured_at timestamptz;
begin
  if v_user_id is null then
    raise exception 'Authentication is required';
  end if;
  if p_check_in_id is null
     or p_local_date is null
     or p_timezone is null
     or not exists (
       select 1 from pg_catalog.pg_timezone_names where name = p_timezone
     )
     or p_local_date > (now() at time zone p_timezone)::date
     or p_weight_kg is null or p_weight_kg not between 30 and 350
     or (p_waist_cm is not null and p_waist_cm not between 30 and 250)
     or (p_body_fat_percent is not null and p_body_fat_percent not between 2 and 75)
     or p_notes is null or char_length(p_notes) > 500 then
    raise exception 'Check-in values are invalid';
  end if;

  select bm.check_in_date into v_old_date
  from public.body_measurements bm
  where bm.user_id = v_user_id
    and bm.check_in_id = p_check_in_id
    and bm.measurement_type = 'weight'
  for update;
  if not found then
    raise exception 'The check-in was not found';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text || least(v_old_date, p_local_date)::text, 0)
  );
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text || greatest(v_old_date, p_local_date)::text, 0)
  );
  if exists (
    select 1
    from public.body_measurements bm
    where bm.user_id = v_user_id
      and bm.measurement_type = 'weight'
      and bm.check_in_id is distinct from p_check_in_id
      and (
        bm.check_in_date = p_local_date
        or (
          bm.check_in_date is null
          and (bm.measured_at at time zone p_timezone)::date = p_local_date
        )
      )
  ) then
    raise exception using
      errcode = '23505',
      message = 'A check-in already exists for this date';
  end if;

  v_measured_at := (p_local_date::timestamp + interval '12 hours')
    at time zone p_timezone;
  update public.body_measurements
  set check_in_date = p_local_date,
      measured_at = v_measured_at,
      notes = p_notes
  where user_id = v_user_id
    and check_in_id = p_check_in_id;

  update public.body_measurements
  set value = round(p_weight_kg, 3),
      unit = 'kg'
  where user_id = v_user_id
    and check_in_id = p_check_in_id
    and measurement_type = 'weight';

  if p_waist_cm is null then
    delete from public.body_measurements
    where user_id = v_user_id
      and check_in_id = p_check_in_id
      and measurement_type = 'waist';
  else
    insert into public.body_measurements (
      user_id, measurement_type, value, unit, measured_at,
      check_in_id, check_in_date, notes
    ) values (
      v_user_id, 'waist', round(p_waist_cm, 3), 'cm', v_measured_at,
      p_check_in_id, p_local_date, p_notes
    )
    on conflict (user_id, check_in_id, measurement_type)
      where check_in_id is not null
    do update set
      value = excluded.value,
      unit = excluded.unit,
      measured_at = excluded.measured_at,
      check_in_date = excluded.check_in_date,
      notes = excluded.notes;
  end if;

  if p_body_fat_percent is null then
    delete from public.body_measurements
    where user_id = v_user_id
      and check_in_id = p_check_in_id
      and measurement_type = 'body_fat';
  else
    insert into public.body_measurements (
      user_id, measurement_type, value, unit, measured_at,
      check_in_id, check_in_date, notes
    ) values (
      v_user_id, 'body_fat', round(p_body_fat_percent, 3), 'percent',
      v_measured_at, p_check_in_id, p_local_date, p_notes
    )
    on conflict (user_id, check_in_id, measurement_type)
      where check_in_id is not null
    do update set
      value = excluded.value,
      unit = excluded.unit,
      measured_at = excluded.measured_at,
      check_in_date = excluded.check_in_date,
      notes = excluded.notes;
  end if;
end;
$$;

create or replace function public.delete_body_progress_checkin(
  p_check_in_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication is required';
  end if;
  delete from public.body_measurements
  where user_id = v_user_id
    and check_in_id = p_check_in_id;
  if not found then
    raise exception 'The check-in was not found';
  end if;
end;
$$;

revoke all on function public.create_body_progress_checkin(
  date, text, numeric, numeric, numeric, text
) from public, anon;
revoke all on function public.update_body_progress_checkin(
  uuid, date, text, numeric, numeric, numeric, text
) from public, anon;
revoke all on function public.delete_body_progress_checkin(uuid)
  from public, anon;
grant execute on function public.create_body_progress_checkin(
  date, text, numeric, numeric, numeric, text
) to authenticated;
grant execute on function public.update_body_progress_checkin(
  uuid, date, text, numeric, numeric, numeric, text
) to authenticated;
grant execute on function public.delete_body_progress_checkin(uuid)
  to authenticated;
