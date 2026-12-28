alter table public.food_logs
  drop constraint food_logs_source_check,
  add constraint food_logs_source_check
    check (source in (
      'usda',
      'open_food_facts',
      'local',
      'custom',
      'ai_estimated',
      'user_estimated'
    ));

alter table public.food_favorites
  drop constraint food_favorites_provider_check,
  add constraint food_favorites_provider_check
    check (provider in ('usda', 'open_food_facts', 'local', 'custom'));
