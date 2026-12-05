create table public.food_favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('usda', 'open_food_facts', 'custom')),
  provider_id text not null check (char_length(btrim(provider_id)) between 1 and 64),
  food_item_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  quantity numeric(12, 3) not null check (quantity between 0.001 and 10000),
  quantity_unit text not null check (quantity_unit in ('g', 'ml', 'serving')),
  created_at timestamptz not null default now(),
  primary key (user_id, provider, provider_id),
  foreign key (food_item_id, user_id)
    references public.food_items (id, user_id) on delete cascade,
  check (
    (provider = 'custom' and food_item_id is not null and food_item_id::text = provider_id and quantity_unit = 'serving')
    or (provider <> 'custom' and food_item_id is null)
  )
);

create index food_favorites_user_created_idx
  on public.food_favorites (user_id, created_at desc, provider, provider_id);
create index food_favorites_food_item_idx
  on public.food_favorites (food_item_id, user_id) where food_item_id is not null;

alter table public.food_favorites enable row level security;
revoke all on table public.food_favorites from public, anon, authenticated;
grant select, insert, update, delete on table public.food_favorites to authenticated;

create policy "Users can read their own favorite foods" on public.food_favorites
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can create their own favorite foods" on public.food_favorites
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own favorite foods" on public.food_favorites
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete their own favorite foods" on public.food_favorites
  for delete to authenticated using ((select auth.uid()) = user_id);
