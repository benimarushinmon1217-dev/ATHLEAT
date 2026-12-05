# Feature status

| Module | Current implementation | Remaining |
| --- | --- | --- |
| Auth and profile | Supabase auth, versioned targets, target history, and owner-scoped downloads with explicit size and date gates and spreadsheet formula protection | Live recovery and download verification, account deletion, target-history pagination |
| Nutrition | Weekly planning, copying and conversion, verified match selection, favorites, camera fallback, and explicit partial-provider failure handling | Live weekly-copy and provider checks, reusable templates, favorite-based planning, and device camera checks |
| Workouts | Routines, schedule, workout search, set completion and reopening, saved-set duplication, rest restoration, and working-set analytics | Live schedule-linkage migration, startup and completion races, signed-in timer flows, RPE/RIR and substitutions |
| Progress | URL-backed Overview, Body, Nutrition, Training, Goals and Reports views with shared range, separate secondary exposure, and completed-period reports | Expanded circumference measurements, historical secondary attribution for unsnapshotted rows, confirmed numeric calorie adjustment |
| Intelligence | Existing weekly reporting and pain guard, database-backed shared quota | Live SQL and concurrency verification, evaluation coverage |
| Dashboard and mobile | Daily nutrition and training first, dated overview, logging shortcuts, six shared navigation destinations, fitness calendar, offline status notice, and manifest | Authenticated viewport checks, camera hardware, browser installation and offline recovery writes |
