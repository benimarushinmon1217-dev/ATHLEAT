alter table public.profiles
  add column age_years smallint,
  add column height_cm numeric(5, 2),
  add column onboarding_completed_at timestamptz;

alter table public.profiles
  add constraint profiles_age_years_range
    check (age_years is null or age_years between 18 and 100),
  add constraint profiles_height_cm_range
    check (height_cm is null or height_cm between 120 and 230);

revoke all on table public.profiles from anon, public;
revoke insert, update, delete on table public.profiles from authenticated;
grant select on table public.profiles to authenticated;

create table public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  measurement_type text not null,
  value numeric(10, 3) not null check (value > 0),
  unit text not null,
  measured_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint body_measurements_type_unit
    check (
      (measurement_type = 'weight' and unit = 'kg')
      or (measurement_type = 'waist' and unit = 'cm')
      or (measurement_type = 'body_fat' and unit = 'percent')
    ),
  constraint body_measurements_value_range
    check (
      (measurement_type = 'weight' and value between 30 and 350)
      or (measurement_type = 'waist' and value between 30 and 250)
      or (measurement_type = 'body_fat' and value between 2 and 75)
    )
);

create index body_measurements_user_type_measured_at_idx
  on public.body_measurements (user_id, measurement_type, measured_at desc);

alter table public.body_measurements enable row level security;
revoke all on table public.body_measurements from anon, public;
grant select on table public.body_measurements to authenticated;

create policy "Users can read their own body measurements"
  on public.body_measurements for select
  to authenticated
  using ((select auth.uid()) = user_id);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_type text not null check (goal_type in ('lose', 'maintain', 'gain')),
  current_weight_kg numeric(7, 3) not null
    check (current_weight_kg between 30 and 350),
  target_weight_kg numeric(7, 3) not null
    check (target_weight_kg between 30 and 350),
  goal_pace_kg_per_week numeric(6, 3) not null default 0
    check (goal_pace_kg_per_week between 0 and 2.5),
  activity_level text not null check (
    activity_level in (
      'sedentary',
      'lightly_active',
      'moderately_active',
      'very_active',
      'extremely_active'
    )
  ),
  effective_from timestamptz not null default now(),
  effective_to timestamptz,
  created_at timestamptz not null default now(),
  constraint goals_effective_range
    check (effective_to is null or effective_to > effective_from),
  constraint goals_weight_direction
    check (
      (goal_type = 'lose' and target_weight_kg < current_weight_kg)
      or (goal_type = 'maintain' and target_weight_kg = current_weight_kg)
      or (goal_type = 'gain' and target_weight_kg > current_weight_kg)
    ),
  constraint goals_maintenance_has_no_pace
    check (goal_type <> 'maintain' or goal_pace_kg_per_week = 0),
  constraint goals_change_has_pace
    check (
      goal_type = 'maintain'
      or goal_pace_kg_per_week between 0.03 and 2.5
    ),
  constraint goals_pace_relative_limit
    check (goal_pace_kg_per_week <= current_weight_kg * 0.007)
);

create unique index goals_one_active_per_user_idx
  on public.goals (user_id)
  where effective_to is null;
create index goals_user_effective_from_idx
  on public.goals (user_id, effective_from desc);

alter table public.goals enable row level security;
revoke all on table public.goals from anon, public;
grant select on table public.goals to authenticated;

create policy "Users can read their own goal history"
  on public.goals for select
  to authenticated
  using ((select auth.uid()) = user_id);

create table public.daily_targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  calories integer not null check (calories between 1000 and 10000),
  protein_g integer not null check (protein_g between 0 and 500),
  carbohydrates_g integer not null check (carbohydrates_g between 0 and 1000),
  fat_g integer not null check (fat_g between 0 and 500),
  source text not null check (source in ('estimated', 'manual')),
  calculation_method text not null,
  calculation_inputs jsonb not null default '{}'::jsonb,
  effective_from timestamptz not null default now(),
  effective_to timestamptz,
  created_at timestamptz not null default now(),
  constraint daily_targets_effective_range
    check (effective_to is null or effective_to > effective_from),
  constraint daily_targets_macros_roughly_match_calories
    check (
      abs(calories - (4 * protein_g + 4 * carbohydrates_g + 9 * fat_g))
      <= greatest(50, round(calories * 0.1))
    )
);

create unique index daily_targets_one_active_per_user_idx
  on public.daily_targets (user_id)
  where effective_to is null;
create index daily_targets_user_effective_from_idx
  on public.daily_targets (user_id, effective_from desc);

alter table public.daily_targets enable row level security;
revoke all on table public.daily_targets from anon, public;
grant select on table public.daily_targets to authenticated;

create policy "Users can read their own nutrition target history"
  on public.daily_targets for select
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.save_profile_and_goals(
  p_display_name text,
  p_age_years smallint,
  p_height_cm numeric,
  p_timezone text,
  p_preferred_units text,
  p_current_weight_kg numeric,
  p_goal_type text,
  p_target_weight_kg numeric,
  p_goal_pace_kg_per_week numeric,
  p_activity_level text,
  p_target_calories integer,
  p_target_protein_g integer,
  p_target_carbohydrates_g integer,
  p_target_fat_g integer,
  p_target_source text,
  p_calculation_method text,
  p_calculation_inputs jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_goal public.goals%rowtype;
  v_target public.daily_targets%rowtype;
  v_latest_weight numeric;
begin
  if v_user_id is null then
    raise exception 'Authentication is required';
  end if;

  if p_display_name is null
     or p_age_years is null
     or p_height_cm is null
     or p_timezone is null
     or p_preferred_units is null
     or p_current_weight_kg is null
     or p_goal_type is null
     or p_target_weight_kg is null
     or p_goal_pace_kg_per_week is null
     or p_activity_level is null
     or p_target_calories is null
     or p_target_protein_g is null
     or p_target_carbohydrates_g is null
     or p_target_fat_g is null
     or p_target_source is null
     or p_calculation_method is null
     or p_calculation_inputs is null
     or not exists (
       select 1
       from pg_catalog.pg_timezone_names
       where name = p_timezone
     )
     or char_length(trim(p_display_name)) not between 1 and 80
     or p_age_years not between 18 and 100
     or p_height_cm not between 120 and 230
     or char_length(p_timezone) not between 1 and 100
     or p_preferred_units not in ('metric', 'imperial')
     or p_current_weight_kg not between 30 and 350
     or p_target_weight_kg not between 30 and 350
     or p_goal_type not in ('lose', 'maintain', 'gain')
     or p_goal_pace_kg_per_week not between 0 and 2.5
     or p_activity_level not in (
       'sedentary',
       'lightly_active',
       'moderately_active',
       'very_active',
       'extremely_active'
     )
     or p_target_calories not between 1000 and 10000
     or p_target_protein_g not between 0 and 500
     or p_target_carbohydrates_g not between 0 and 1000
     or p_target_fat_g not between 0 and 500
     or p_target_source not in ('estimated', 'manual')
     or char_length(p_calculation_method) not between 1 and 100 then
    raise exception 'Profile or target values are invalid';
  end if;

  if (p_goal_type = 'lose' and p_target_weight_kg >= p_current_weight_kg)
     or (p_goal_type = 'maintain' and p_target_weight_kg <> p_current_weight_kg)
     or (p_goal_type = 'gain' and p_target_weight_kg <= p_current_weight_kg)
     or (p_goal_type = 'maintain' and p_goal_pace_kg_per_week <> 0)
     or (p_goal_type <> 'maintain' and p_goal_pace_kg_per_week < 0.03)
     or p_goal_pace_kg_per_week > p_current_weight_kg * 0.007 then
    raise exception 'Goal values are invalid';
  end if;

  if abs(
    p_target_calories
      - (4 * p_target_protein_g + 4 * p_target_carbohydrates_g + 9 * p_target_fat_g)
  ) > greatest(50, round(p_target_calories * 0.1)) then
    raise exception 'Nutrition targets are inconsistent';
  end if;

  insert into public.profiles (id)
    values (v_user_id)
    on conflict (id) do nothing;

  select *
    into v_profile
    from public.profiles
    where id = v_user_id
    for update;

  if not found then
    raise exception 'The user profile has not been created';
  end if;

  update public.profiles
    set display_name = trim(p_display_name),
        age_years = p_age_years,
        height_cm = p_height_cm,
        timezone = p_timezone,
        preferred_units = p_preferred_units,
        onboarding_completed_at = coalesce(onboarding_completed_at, now())
    where id = v_user_id;

  select value
    into v_latest_weight
    from public.body_measurements
    where user_id = v_user_id
      and measurement_type = 'weight'
    order by measured_at desc
    limit 1;

  if v_latest_weight is distinct from round(p_current_weight_kg, 3) then
    insert into public.body_measurements (
      user_id,
      measurement_type,
      value,
      unit
    ) values (
      v_user_id,
      'weight',
      round(p_current_weight_kg, 3),
      'kg'
    );
  end if;

  select *
    into v_goal
    from public.goals
    where user_id = v_user_id and effective_to is null
    for update;

  if not found
     or v_goal.goal_type is distinct from p_goal_type
     or v_goal.current_weight_kg is distinct from round(p_current_weight_kg, 3)
     or v_goal.target_weight_kg is distinct from round(p_target_weight_kg, 3)
     or v_goal.goal_pace_kg_per_week is distinct from round(p_goal_pace_kg_per_week, 3)
     or v_goal.activity_level is distinct from p_activity_level then
    update public.goals
      set effective_to = now()
      where user_id = v_user_id and effective_to is null;

    insert into public.goals (
      user_id,
      goal_type,
      current_weight_kg,
      target_weight_kg,
      goal_pace_kg_per_week,
      activity_level
    ) values (
      v_user_id,
      p_goal_type,
      round(p_current_weight_kg, 3),
      round(p_target_weight_kg, 3),
      round(p_goal_pace_kg_per_week, 3),
      p_activity_level
    );
  end if;

  select *
    into v_target
    from public.daily_targets
    where user_id = v_user_id and effective_to is null
    for update;

  if not found
     or v_target.calories is distinct from p_target_calories
     or v_target.protein_g is distinct from p_target_protein_g
     or v_target.carbohydrates_g is distinct from p_target_carbohydrates_g
     or v_target.fat_g is distinct from p_target_fat_g
     or v_target.source is distinct from p_target_source
     or v_target.calculation_method is distinct from p_calculation_method
     or v_target.calculation_inputs is distinct from p_calculation_inputs then
    update public.daily_targets
      set effective_to = now()
      where user_id = v_user_id and effective_to is null;

    insert into public.daily_targets (
      user_id,
      calories,
      protein_g,
      carbohydrates_g,
      fat_g,
      source,
      calculation_method,
      calculation_inputs
    ) values (
      v_user_id,
      p_target_calories,
      p_target_protein_g,
      p_target_carbohydrates_g,
      p_target_fat_g,
      p_target_source,
      p_calculation_method,
      p_calculation_inputs
    );
  end if;
end;
$$;

revoke all on function public.save_profile_and_goals(
  text, smallint, numeric, text, text, numeric, text, numeric, numeric,
  text, integer, integer, integer, integer, text, text, jsonb
) from public, anon;
grant execute on function public.save_profile_and_goals(
  text, smallint, numeric, text, text, numeric, text, numeric, numeric,
  text, integer, integer, integer, integer, text, text, jsonb
) to authenticated;
