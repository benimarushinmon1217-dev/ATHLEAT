alter table public.food_favorites
  add column updated_at timestamptz not null default now();

create trigger set_food_favorites_updated_at
  before update on public.food_favorites
  for each row execute function public.set_updated_at();
