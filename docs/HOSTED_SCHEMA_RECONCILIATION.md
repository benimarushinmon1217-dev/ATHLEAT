# Hosted Supabase schema reconciliation

This is a read-only inventory and migration-planning note. It does not authorize a migration or a production data change.

## Observed state

The active hosted database reports PostgreSQL 17 and healthy status, but its migration-history API returns no recorded versions. A catalog query found eleven public application tables, all with RLS enabled, and no application tables in `athleat_private`:

`body_measurements`, `custom_exercises`, `daily_targets`, `exercise_library`, `food_items`, `food_logs`, `goals`, `profiles`, `workout_exercises`, `workout_sets`, and `workouts`.

The later repository tables `saved_meals`, `workout_routines`, `workout_routine_exercises`, `food_favorites`, `workout_schedule`, `meal_plans`, and `account_deletion_requests` were not present. Existing food/workout tables have records; no user row contents were queried.

The existing tables also contain later changes from the repository chain:

- `workout_sets.load_lb` exists, and its column comment identifies the kilogram-to-pound conversion used by `20261106220000_workout_loads_in_pounds.sql`.
- `body_measurements.check_in_id` and `check_in_date` exist, as introduced by `20261106230000_weekly_body_progress_checkins.sql`.
- `profiles.preferred_units` has a `metric` database default. The owner confirmed metric for new profiles in the Philippines-focused app, so local form defaults now match and migration `20261229150000_default_metric_profile_units.sql` restores the database default to metric after the historical imperial migration. It changes no existing rows. No existing profile values were read or changed. The hosted schema still needs full reconciliation because its migration ledger is empty and later app tables are missing.

This is a mixed schema state with no version ledger. The empty ledger does not mean the database is a fresh baseline. The exact path by which later columns arrived is unknown.

## Safe reconciliation sequence

1. Confirm the project identity and preserve the current application release.
2. Capture the provider backup and a schema-only catalog export in protected storage. Verify the provider-supported restore procedure without exposing production user rows to public CI or disposable accounts.
3. Inventory every schema, table, column, constraint, index, policy, effective table/function grant, trigger, event trigger, and extension. Classify each repository migration as present, absent, partially present, or ambiguous. Treat data-transforming migrations separately from additive DDL.
4. Preserve the confirmed metric default for new profiles. Do not rewrite existing preferences while aligning migrations.
5. On a protected staging copy or equivalent isolated environment, rehearse a baseline-alignment plan that preserves existing rows and objects. Verify Auth signup, RLS isolation, application RPCs, account deletion, and migrations 25–26 there.
6. Only after the inventory, restore evidence, and rehearsal agree should an ordered production migration plan be prepared for explicit deployment approval.

Until this sequence is complete, do not replay the whole local migration chain, mark migrations applied, repair migration history, reset the project, or drop/recreate existing tables. The Auth trigger grant revocation is a separately approved one-line privilege change; it did not add a migration-history entry and does not reconcile the rest of the schema.
