create table public.food_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 160),
  brand text check (brand is null or char_length(brand) <= 120),
  source text not null default 'custom' check (source = 'custom'),
  source_food_id text,
  barcode text,
  serving_description text not null
    check (char_length(trim(serving_description)) between 1 and 160),
  serving_size numeric(12, 3) not null check (serving_size >= 0.001),
  serving_unit text not null check (serving_unit in ('g', 'ml', 'piece')),
  nutrient_basis text not null default 'per_serving'
    check (nutrient_basis = 'per_serving'),
  basis_quantity numeric(12, 3) not null default 1
    check (basis_quantity = 1),
  basis_unit text not null default 'serving'
    check (basis_unit = 'serving'),
  calories numeric(10, 3) check (calories is null or calories >= 0),
  protein_g numeric(10, 3) check (protein_g is null or protein_g >= 0),
  carbohydrates_g numeric(10, 3)
    check (carbohydrates_g is null or carbohydrates_g >= 0),
  fat_g numeric(10, 3) check (fat_g is null or fat_g >= 0),
  image_url text,
  source_attribution text not null default 'User-created',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  constraint custom_food_has_at_least_one_nutrient
    check (
      calories is not null
      or protein_g is not null
      or carbohydrates_g is not null
      or fat_g is not null
    )
);

create index food_items_user_name_idx
  on public.food_items (user_id, lower(name));

alter table public.food_items enable row level security;
revoke all on table public.food_items from anon, public;
grant select, insert, update, delete on table public.food_items to authenticated;

create policy "Users can read their own custom foods"
  on public.food_items for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own custom foods"
  on public.food_items for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own custom foods"
  on public.food_items for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own custom foods"
  on public.food_items for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_food_items_updated_at
  before update on public.food_items
  for each row execute function public.set_updated_at();

create table public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  food_item_id uuid,
  food_name_snapshot text not null
    check (char_length(trim(food_name_snapshot)) between 1 and 160),
  brand_snapshot text,
  source text not null check (source in ('usda', 'open_food_facts', 'custom')),
  data_type_snapshot text,
  source_food_id text,
  barcode text,
  source_attribution text not null,
  meal_type text not null
    check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  serving_description text not null,
  serving_size numeric(12, 3),
  serving_unit text check (serving_unit is null or serving_unit in ('g', 'ml', 'piece')),
  nutrient_basis text not null
    check (nutrient_basis in ('per_100g', 'per_100ml', 'per_serving')),
  basis_quantity numeric(12, 3) not null check (basis_quantity > 0),
  basis_unit text not null check (basis_unit in ('g', 'ml', 'serving')),
  basis_calories numeric(10, 3)
    check (basis_calories is null or basis_calories >= 0),
  basis_protein_g numeric(10, 3)
    check (basis_protein_g is null or basis_protein_g >= 0),
  basis_carbohydrates_g numeric(10, 3)
    check (basis_carbohydrates_g is null or basis_carbohydrates_g >= 0),
  basis_fat_g numeric(10, 3)
    check (basis_fat_g is null or basis_fat_g >= 0),
  quantity numeric(12, 3) not null
    check (quantity >= 0.001 and quantity <= 10000),
  quantity_unit text not null check (quantity_unit in ('g', 'ml', 'serving')),
  calories numeric(10, 3),
  protein_g numeric(10, 3),
  carbohydrates_g numeric(10, 3),
  fat_g numeric(10, 3),
  logged_at timestamptz not null default now(),
  local_date date not null,
  timezone text not null check (char_length(timezone) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  constraint food_logs_basis_unit_match
    check (
      (nutrient_basis = 'per_100g' and basis_quantity = 100 and basis_unit = 'g')
      or (nutrient_basis = 'per_100ml' and basis_quantity = 100 and basis_unit = 'ml')
      or (nutrient_basis = 'per_serving' and basis_quantity = 1 and basis_unit = 'serving')
    ),
  constraint food_logs_quantity_unit_match
    check (quantity_unit = basis_unit),
  constraint food_logs_serving_details
    check (
      ((serving_size is null) = (serving_unit is null))
      and (serving_size is null or serving_size > 0)
    ),
  constraint food_logs_has_nutrition
    check (
      basis_calories is not null
      or basis_protein_g is not null
      or basis_carbohydrates_g is not null
      or basis_fat_g is not null
    ),
  constraint food_logs_custom_reference
    check (source = 'custom' or food_item_id is null),
  constraint food_logs_provider_identifier
    check (source = 'custom' or source_food_id is not null),
  foreign key (food_item_id, user_id)
    references public.food_items (id, user_id)
    on delete set null (food_item_id)
);

create index food_logs_user_local_date_idx
  on public.food_logs (user_id, local_date, logged_at);
create index food_logs_user_food_item_idx
  on public.food_logs (user_id, food_item_id)
  where food_item_id is not null;

alter table public.food_logs enable row level security;
revoke all on table public.food_logs from anon, public;
grant select, insert, update, delete on table public.food_logs to authenticated;

create policy "Users can read their own food logs"
  on public.food_logs for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own food logs"
  on public.food_logs for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own food logs"
  on public.food_logs for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own food logs"
  on public.food_logs for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create function public.prepare_food_log()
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
      new.created_at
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
      old.created_at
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

create trigger prepare_food_log_before_write
  before insert or update on public.food_logs
  for each row execute function public.prepare_food_log();
