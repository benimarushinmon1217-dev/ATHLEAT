do $$
declare
  v_has_kg_column boolean;
  v_has_lb_column boolean;
  v_lb_column_comment text;
  v_lb_attnum smallint;
begin
  lock table public.workout_sets in access exclusive mode;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'workout_sets'
      and column_name = 'load_kg'
  ) into v_has_kg_column;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'workout_sets'
      and column_name = 'load_lb'
  ) into v_has_lb_column;

  if v_has_kg_column and not v_has_lb_column then
    alter table public.workout_sets
      drop constraint if exists workout_sets_load_kg_check;
    alter table public.workout_sets
      rename column load_kg to load_lb;

    alter table public.workout_sets
      disable trigger set_workout_sets_updated_at;
    update public.workout_sets
    set load_lb = round(load_lb * 2.2046226218, 3)
    where load_lb is not null;
    alter table public.workout_sets
      enable trigger set_workout_sets_updated_at;

    alter table public.workout_sets
      add constraint workout_sets_load_lb_check
      check (load_lb is null or load_lb between 0 and 22046.226);
    comment on column public.workout_sets.load_lb is
      'Canonical external load in pounds (lbs), migrated from kilograms using 2.2046226218 lbs per kg.';
  elsif v_has_lb_column and not v_has_kg_column then
    select a.attnum
    into v_lb_attnum
    from pg_catalog.pg_attribute a
    where a.attrelid = 'public.workout_sets'::regclass
      and a.attname = 'load_lb'
      and not a.attisdropped;

    v_lb_column_comment := pg_catalog.col_description(
      'public.workout_sets'::regclass,
      v_lb_attnum
    );
    if v_lb_column_comment is distinct from
      'Canonical external load in pounds (lbs), migrated from kilograms using 2.2046226218 lbs per kg.' then
      raise exception
        'workout_sets.load_lb exists without the pounds migration marker; refusing to guess whether values need conversion';
    end if;

    if not exists (
      select 1
      from pg_catalog.pg_constraint c
      where c.conrelid = 'public.workout_sets'::regclass
        and c.conname = 'workout_sets_load_lb_check'
    ) then
      alter table public.workout_sets
        add constraint workout_sets_load_lb_check
        check (load_lb is null or load_lb between 0 and 22046.226);
    end if;
  else
    raise exception
      'Expected exactly one of workout_sets.load_kg or workout_sets.load_lb; refusing an ambiguous workout load migration';
  end if;
end;
$$;
