# Hosted Supabase schema reconciliation

This is a read-only inventory and migration-planning note. It does not authorize a migration or a production data change.

## Observed state

The active hosted database reports PostgreSQL 17 and healthy status, but its migration-history API returns no recorded versions. A catalog query found eleven public application tables, all with RLS enabled, and no application tables in `athleat_private`:

`body_measurements`, `custom_exercises`, `daily_targets`, `exercise_library`, `food_items`, `food_logs`, `goals`, `profiles`, `workout_exercises`, `workout_sets`, and `workouts`.

The connected Supabase organization is on the Free plan. Supabase's current guidance says Free projects do not get automatic daily backups; the owner must use the CLI dump path and keep an off-site backup ([backup guide](https://supabase.com/docs/guides/platform/backups), [Free plan FAQ](https://supabase.com/kb/faqs/platform/free-plan-backups)). On the current workstation, the Supabase CLI and `pg_dump` are absent, and the installed Docker client cannot access the Docker Desktop engine (`docker info` returns permission denied). No production dump was attempted. The backup and verified-restore gate therefore remains open; exported data must stay out of this public repository.

The later repository tables `saved_meals`, `workout_routines`, `workout_routine_exercises`, `food_favorites`, `workout_schedule`, `meal_plans`, and `account_deletion_requests` were not present. Existing food/workout tables have records; no user row contents were queried.

The hosted nutrition schema has a confirmed functional mismatch: `food_logs_source_check` only accepts `usda`, `open_food_facts`, and `custom`, while repository actions write `local`, `ai_estimated`, and `user_estimated`. Hosted `food_logs` also lacks `estimation_confidence` and `estimation_note`, which estimate actions include in inserts. The `food_favorites` table is absent. Local migration `20261206010000_local_philippine_foods.sql` allows the additional log sources but also alters `food_favorites`, so it cannot be applied unchanged to this hosted schema. Local-food and estimated-meal saves, plus favorite persistence, are therefore expected to fail against the current hosted schema. This conclusion is based on catalog metadata and source inspection; no production write was attempted.

The existing tables also contain later changes from the repository chain:

- `workout_sets.load_lb` exists, and its column comment identifies the kilogram-to-pound conversion used by `20261106220000_workout_loads_in_pounds.sql`.
- `body_measurements.check_in_id` and `check_in_date` exist, as introduced by `20261106230000_weekly_body_progress_checkins.sql`.
- `profiles.preferred_units` has a `metric` database default. The owner confirmed metric for new profiles in the Philippines-focused app, so local form defaults now match and migration `20261229150000_default_metric_profile_units.sql` restores the database default to metric after the historical imperial migration. It changes no existing rows. No existing profile values were read or changed. The hosted schema still needs full reconciliation because its migration ledger is empty and later app tables are missing.

## Current metadata-only security and performance checks

A fresh project read confirmed the migration list is still empty, all eleven public app tables have RLS enabled, and the Supabase security, performance, and health checks completed. The inspection read catalog metadata only, not user records.

- The previous `handle_new_user()` grant fix is still effective: neither `anon` nor `authenticated` can execute it, and the Auth trigger remains separate from API-role function grants.
- Four app RPCs (`save_profile_and_goals` and the three body-progress-check-in functions) are `SECURITY DEFINER`, executable by `authenticated` but not `anon`, and reference `auth.uid()`. Their `search_path` is pinned empty. The advisor reports them because authenticated execution is allowed; that access is required by the current application calls and should not be revoked blindly.
- `public.rls_auto_enable()` is a platform-owned `SECURITY DEFINER` event-trigger function with `search_path` pinned to `pg_catalog`. It is attached to the enabled `ensure_rls` event trigger and is absent from repository migration sources. On December 29, `EXECUTE` was revoked from `PUBLIC`, `anon`, and `authenticated`; catalog verification shows both API roles cannot execute it, `postgres` still can, and `ensure_rls` remains enabled. A disposable PostgreSQL 17.12.0.006 rehearsal confirmed that the trigger still enables RLS on a new public table after the revoke. This standalone DCL is not in the empty hosted migration ledger. The refreshed Supabase security check no longer flags anonymous execution of this function. PostgreSQL defines `event_trigger` functions for event callbacks, not ordinary function calls ([PostgreSQL trigger-function docs](https://www.postgresql.org/docs/current/plpgsql-trigger.html)); Supabase documents this auto-RLS function as an event-trigger pattern ([Supabase event-trigger docs](https://supabase.com/docs/guides/database/postgres/event-triggers)).
- The current public app tables are owned by `postgres`. Effective table grants include `TRUNCATE`, `REFERENCES`, `TRIGGER`, and PostgreSQL 17 `MAINTAIN` for `authenticated`; `anon` has none of those effective privileges on the current app tables. Supabase documents that the Data API does not use these privileges and that `anon`/`authenticated` cannot connect directly, so this check found no direct REST path to those operations. SQL executed as a client role could still use the grants. Local migration `20261229160000_restrict_public_table_ddl_privileges.sql` revokes only those four privileges from `PUBLIC`, `anon`, and `authenticated` on current public tables and future public tables created by `postgres`; row-level DML grants and `service_role` are preserved. It passed a focused rehearsal on a disposable Supabase PostgreSQL 17.12.0.006 container: the privileges were absent on synthetic existing and future tables, authenticated DML remained, and `service_role` remained unchanged. The temporary container was removed. The migration has not been applied to the hosted project. Supabase does not let `postgres` change `supabase_admin`'s default privileges; the application tables observed here are `postgres`-owned. See [Supabase's grants and RLS guidance](https://supabase.com/docs/guides/api/securing-your-api) and [default privilege limits](https://supabase.com/kb/troubleshooting/cant-change-the-default-privileges-of-supabase_admin-in-the-public-schema-448af9).
- Leaked-password protection is disabled in hosted Auth and needs owner review in project settings.
- The performance check still reports four unindexed foreign keys, matching the four indexes in migration `20261229140000_child_foreign_key_indexes.sql`, which has not been applied. It also reports five currently unused indexes; low observed use alone is not enough evidence to remove them.

This is a mixed schema state with no version ledger. The empty ledger does not mean the database is a fresh baseline. The exact path by which later columns arrived is unknown.

## Safe reconciliation sequence

1. Confirm the project identity and preserve the current application release.
2. For this Free-plan project, create owner-managed CLI dumps in private protected off-site storage and verify a restore into a safe staging target. Do not place data dumps in this public repository. This cannot proceed on the current workstation until backup tooling is available and Docker access is restored; no production user rows should enter public CI or disposable accounts.
3. Inventory every schema, table, column, constraint, index, policy, effective table/function grant, trigger, event trigger, and extension. Classify each repository migration as present, absent, partially present, or ambiguous. Treat data-transforming migrations separately from additive DDL.
4. Preserve the confirmed metric default for new profiles. Do not rewrite existing preferences while aligning migrations.
5. On a protected staging copy or equivalent isolated environment, rehearse a baseline-alignment plan that preserves existing rows and objects. Verify Auth signup, RLS isolation, application RPCs, account deletion, and migrations 25–27 there.
6. Only after the inventory, restore evidence, and rehearsal agree should an ordered production migration plan be prepared for explicit deployment approval.

Until this sequence is complete, do not replay the whole local migration chain, mark migrations applied, repair migration history, reset the project, or drop/recreate existing tables. The one-line grant restrictions on `handle_new_user()` and `rls_auto_enable()` are standalone DCL changes; neither adds a migration-history entry or reconciles the rest of the schema.
