alter table public.food_logs
  drop constraint food_logs_source_check,
  add constraint food_logs_source_check
    check (source in (
      'usda',
      'open_food_facts',
      'custom',
      'ai_estimated',
      'user_estimated'
    )),
  drop constraint food_logs_provider_identifier,
  add constraint food_logs_provider_identifier
    check (
      source in ('custom', 'ai_estimated', 'user_estimated')
      or source_food_id is not null
    ),
  add column estimation_confidence text
    check (
      estimation_confidence is null
      or estimation_confidence in ('low', 'medium', 'high')
    ),
  add column estimation_note text
    check (estimation_note is null or char_length(estimation_note) <= 500);

create or replace function public.prepare_food_log()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_timezone_names
    where name = new.timezone
  ) then
    raise exception 'A valid IANA timezone is required';
  end if;

  if new.local_date <> (new.logged_at at time zone new.timezone)::date then
    raise exception 'The food log date does not match its timestamp and timezone';
  end if;

  if tg_op = 'UPDATE' then
    if new.food_item_id is distinct from old.food_item_id
       and not (old.food_item_id is not null and new.food_item_id is null) then
      raise exception 'Food log custom-food references cannot be reassigned';
    end if;

    if row(
      new.user_id,
      new.id,
      new.food_name_snapshot,
      new.brand_snapshot,
      new.source,
      new.data_type_snapshot,
      new.source_food_id,
      new.barcode,
      new.source_attribution,
      new.serving_description,
      new.serving_size,
      new.serving_unit,
      new.nutrient_basis,
      new.basis_quantity,
      new.basis_unit,
      new.basis_calories,
      new.basis_protein_g,
      new.basis_carbohydrates_g,
      new.basis_fat_g,
      new.logged_at,
      new.local_date,
      new.timezone,
      new.created_at,
      new.estimation_confidence,
      new.estimation_note
    ) is distinct from row(
      old.user_id,
      old.id,
      old.food_name_snapshot,
      old.brand_snapshot,
      old.source,
      old.data_type_snapshot,
      old.source_food_id,
      old.barcode,
      old.source_attribution,
      old.serving_description,
      old.serving_size,
      old.serving_unit,
      old.nutrient_basis,
      old.basis_quantity,
      old.basis_unit,
      old.basis_calories,
      old.basis_protein_g,
      old.basis_carbohydrates_g,
      old.basis_fat_g,
      old.logged_at,
      old.local_date,
      old.timezone,
      old.created_at,
      old.estimation_confidence,
      old.estimation_note
    ) then
      raise exception 'Food log nutrition snapshots and date provenance are immutable';
    end if;
  end if;

  new.calories := case
    when new.basis_calories is null then null
    else round(new.basis_calories * new.quantity / new.basis_quantity, 3)
  end;
  new.protein_g := case
    when new.basis_protein_g is null then null
    else round(new.basis_protein_g * new.quantity / new.basis_quantity, 3)
  end;
  new.carbohydrates_g := case
    when new.basis_carbohydrates_g is null then null
    else round(new.basis_carbohydrates_g * new.quantity / new.basis_quantity, 3)
  end;
  new.fat_g := case
    when new.basis_fat_g is null then null
    else round(new.basis_fat_g * new.quantity / new.basis_quantity, 3)
  end;
  new.updated_at := now();
  return new;
end;
$$;
