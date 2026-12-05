create table public.saved_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  servings integer not null check (servings between 1 and 1000),
  ingredients jsonb not null check (
    case when jsonb_typeof(ingredients) = 'array'
      then jsonb_array_length(ingredients) between 1 and 100
      else false
    end
  ),
  created_at timestamptz not null default now()
);

create index saved_meals_user_created_idx
  on public.saved_meals (user_id, created_at desc);

alter table public.saved_meals enable row level security;
revoke all on table public.saved_meals from public, anon, authenticated;
grant select, insert, delete on table public.saved_meals to authenticated;

create policy "Users can read their own saved meals" on public.saved_meals
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can create their own saved meals" on public.saved_meals
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can delete their own saved meals" on public.saved_meals
  for delete to authenticated using ((select auth.uid()) = user_id);
