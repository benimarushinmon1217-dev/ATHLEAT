## 2027-01-01 Reject whitespace-only AI configuration

- **Checkout** Started from clean `main` at `ad3ff36d77e1d877caea387f53c373017217089c`, matching `origin/main`; `.serena/` was not accessed.
- **Finding and fix** A whitespace-only `OPENAI_API_KEY` was treated as configured. Intelligence could therefore create a database client and consume quota before the provider rejected the key. The route and shared provider client now trim the setting and treat an empty result as unconfigured.
- **Focused tests** `npm run test -- src/app/api/intelligence/route.test.ts src/services/ai/openai.test.ts` passed 14/14 across 2 files. The route test confirms no database, quota, or reply work; the provider test confirms no fetch.
- **Release verification** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 754 tests across 146 files, Next.js 16.5.3 production build, disposable runner guards 4/4, and HTTP smoke 25/25. The first attempt encountered an ignored generated Next dev validator for the earlier temporary layout fixture; after removing that stale generated file, the complete rerun passed.
- **Limits** No live provider or hosted Supabase request was made and no secret value was inspected. Authenticated provider/configuration behavior remains unverified.

## 2027-01-01 Recheck dependency audit

- **Checkout** Read-only checks on clean `main` at `668438a3bf51e9a04ad29997732985ee8bd58cf6`, matching `origin/main`; `.serena/` was not accessed.
- **Checks** `npm audit --json` and `npm audit --omit=dev --json` each exited 0 and reported zero vulnerabilities across all severity levels. `npm ls --depth=0` exited 0 with the declared top-level dependencies installed consistently.
- **Limits** No dependencies or lockfiles changed. No application source changed, so `npm run verify:release` was not rerun. The repository license decision remains open; this audit does not resolve it.

## 2027-01-01 Verify isolated mobile nutrition summary layout

- **Checkout** Started from clean `main` at `608defea2f79482b7925c60986961134175e902f`, matching `origin/main`; `.serena/` was not accessed.
- **Review** Rendered the actual `TodayNutritionSummary` component in a temporary local-only fixture with synthetic long calorie and macro totals. Headless Chromium checked 320, 360, 390, 430, 768, 1024, and 1440 CSS-pixel widths; document scroll width matched the viewport at every size, and visual inspection at 320, 390, and 768 px showed the card and values stayed within bounds. No layout defect was reproduced.
- **Focused tests** `npm run test -- src/features/nutrition/components/today-nutrition-summary.test.ts` passed 6/6.
- **Cleanup and limits** Removed the temporary fixture and proxy exception and stopped the local server. This verifies the isolated component, not a signed-in dashboard or real nutrition data. No account, database, provider, or hosted service was accessed; no app code changed, so `npm run verify:release` was not rerun.

## 2027-01-01 Review ATHLEAT Intelligence data boundaries

- **Checkout** Read-only review on clean `main` at `5f6f2748734488c336657d980f7220d9735872a5`, matching `origin/main`; `.serena/` was not accessed.
- **Review** The Intelligence route authenticates before loading data or consuming AI quota. Context queries scope private profile, goal, measurement, nutrition, workout, and custom-exercise records to the authenticated user, bound history sizes, omit workout notes, and restrict recommendations to the shared library plus that user's custom exercises. Provider responses are schema-checked and exercise names are checked against the allowed catalog. No deterministic source defect was found.
- **Focused tests** `npm run test -- src/services/ai/intelligence-context.test.ts src/services/ai/intelligence.test.ts src/app/api/intelligence/route.test.ts` passed 23/23 across 3 files; provider fetches and database access were mocked.
- **Limits** This does not verify live provider behavior, effective RLS, or signed-in user data. No application source changed, so `npm run verify:release` was not rerun. No live provider, hosted service, database, production data, or secret was accessed.

## 2027-01-01 Review Progress chart data and accessibility

- **Checkout** Read-only review on clean `main` at `8a529431703d1a0bfada465cb829eb43b8abe9c1`, matching `origin/main`; `.serena/` was not accessed.
- **Review** Progress line charts retain missing-data gaps, place dated values within the selected range, expose chart and point descriptions to assistive technology, and show the point value on keyboard focus. Macro breakdowns use complete totals and cap the display at the latest 14 complete days. No source-level defect was found.
- **Focused tests** `npm run test -- src/features/progress/components/progress-charts.test.ts src/features/progress/components/progress-dashboard.test.ts` passed 4/4 across 2 files.
- **Limits** The static-render and synthetic-dashboard tests do not prove responsive pixel layout or signed-in persisted-data behavior. No source changed, so `npm run verify:release` was not rerun; no database or hosted service was accessed.

## 2027-01-01 Recheck workout set race migration source

- **Checkout** Read-only review on clean `main` at `b071a614a401458ef05c0b5b31e6b4c0563b20d3`, matching `origin/main`; `.serena/` was not accessed.
- **Review** Migration `20261230110000_protect_completed_workout_set_races.sql` locks the parent workout linked by the set owner and exercise, permits set mutations only while the workout is active, and prevents changing the set owner or exercise. The next migration replaces the trigger to cover inserts too; the trigger-depth path preserves cascade deletes. No source-level defect was found. These contracts do not demonstrate PostgreSQL lock behavior or concurrent outcomes.
- **Focused tests** `npm run test -- src/features/workouts/completed-set-race-migration-contract.test.ts` passed 6/6.
- **Runtime blocker** Supabase CLI and `psql` are unavailable, no Docker containers are running, and loopback port 54321 refuses connections. The migration was not applied. It still needs concurrency tests on an already available disposable local Supabase database with synthetic accounts; no hosted database or production data was accessed.

## 2027-01-01 Review profile macro percentage allocation

- **Checkout** Reviewed clean `main` at `d3611318560255d745b4c09960eedd12dda15569`, matching `origin/main`; `.serena/` was not accessed.
- **Review** The Profile macro allocator accepts whole percentage shares only, bounds each share to 0–100, requires a complete 100% split and supported calorie target, and rejects allocations beyond target gram limits. Existing macros are converted to whole percentages with largest-remainder rounding that preserves a 100% total. No deterministic allocation defect was found.
- **Focused tests** `npm run test -- src/domain/goals/macro-allocation.test.ts` passed 3/3.
- **Exact-SHA CI** GitHub Actions run `53078535401` passed `npm run verify:release` on exact commit `d3611318560255d745b4c09960eedd12dda15569`.
- **Limits** These domain tests do not exercise the signed-in Profile form or persisted RPC/RLS behavior. No application source changed in this review, so no additional release run was needed. No database or hosted service was accessed.

## 2027-01-01 Announce target-history load failures

- **Checkout** Started clean on `main` at `e4f7856dabb5e9e0aefa454fb60be7693eada203`, matching `origin/main`; `.serena/` was not accessed.
- **Finding and fix** When saved nutrition target history failed to load in Profile settings, the error used `role="status"`, which may not promptly announce that requested history is unavailable. The failure now uses `role="alert"`; the empty-history state remains informational.
- **Focused tests** `npm run test -- src/features/profile/target-history-feedback.test.ts src/features/profile/data.test.ts src/features/profile/target-display.test.ts` passed 16/16 across 3 files.
- **Release verification** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 752 tests across 146 files, Next.js 16.5.3 production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase, authenticated browser, and external-provider checks were skipped.
- **Limits** No database or hosted service was accessed. Persisted target history, Auth/RLS, and the workout race migration remain unverified because a disposable local Supabase/Auth stack is unavailable.

## 2027-01-01 Review user-local date boundaries

- **Checkout** Read-only audit on clean `main` at `99fd7f3b8d1f65d579bd4795845da2f44c0cef78`, matching `origin/main`; `.serena/` was not accessed.
- **Review** Calendar date selection and account export validate local dates before deriving UTC bounds. Workout week boundaries and nutrition planning use calendar-day arithmetic, while timezone conversion handles DST, skipped midnight, and a skipped whole local date. The historical pre-1000 behavior of the generic date helper is outside current Calendar/export supported ranges and was not changed. No defect was found in supported user-date flows.
- **Focused tests** `npm run test -- src/lib/dates/local-date.test.ts src/features/calendar/calendar-window.test.ts src/domain/workouts/date-range.test.ts` passed 13/13 across 3 files.
- **Limits** No application source changed, so `npm run verify:release` was not rerun. Persisted local-date behavior and RLS remain unverified without disposable Supabase; no database or hosted service was accessed.

## 2027-01-01 Review onboarding save and retry boundaries

- **Checkout** Read-only audit on clean `main` at `a28afefcaf1c4312efba1548cf92683aba2bcdf3`, matching `origin/main`; `.serena/` was not accessed.
- **Review** The onboarding route requires an authenticated user, loads owner-scoped profile inputs, and redirects users whose onboarding is complete. Form validation bounds age, timezone, height, weights, goal direction, calorie targets, and macro balance before the server action estimates targets and calls the atomic `save_profile_and_goals` RPC. Save failures retain retry feedback; completed saves refresh and navigate. No deterministic route, validation, or retry defect was found.
- **Focused tests** `npm run test -- src/features/profile/actions.test.ts src/features/profile/action-safety.test.ts src/features/profile/data.test.ts src/features/profile/schemas.test.ts src/features/profile/components/profile-wizard.test.ts src/features/profile/defaults.test.ts` passed 30/30 across 6 files.
- **Limits** The route and persisted RPC were not exercised with a real or disposable Auth/database stack. No source changed, so `npm run verify:release` was not rerun. Supabase CLI, `psql`, and a local database remain unavailable; no hosted service or production data was accessed.

## 2027-01-01 Review Progress goal-trend and maintenance gates

- **Checkout** Read-only source audit on clean `main` at `9f301880fed86def6e0abb3681fc68db3630f665`, matching `origin/main`; `.serena/` was not accessed.
- **Review** Trend estimates use four completed local weeks, require at least three distinct weight days in every week, and exclude the current incomplete day. Projections require a goal covering the full window, stable direction, bounded weekly changes, and a one-to-twelve-week range. Recorded maintenance requires four stable weekly weight averages and complete non-estimated calorie logs across all 28 days; inconsistent daily or weekly intake is withheld. No deterministic calculation or gating defect was found in these paths.
- **Focused tests** `npm run test -- src/domain/progress/adaptive-goals.test.ts src/domain/progress/maintenance.test.ts src/features/progress/components/progress-dashboard.test.ts src/features/progress/data.test.ts` passed 19/19 across 4 files.
- **Limits** No application source changed, so `npm run verify:release` was not rerun. These deterministic tests do not verify persisted measurement/food data, Auth/RLS, or real user behavior; disposable local Supabase remains unavailable. No database or hosted service was accessed.

## 2027-01-01 Review canonical workout load units

- **Checkout** Read-only audit on clean `main` at `3238095ff814a3c4d53334d66939e8d4d295f80b`, matching `origin/main`; `.serena/` was not accessed.
- **Review** Set and routine inputs validate the selected `kg`/`lb` unit and supported range. Workout set saves and routine plans convert to canonical pounds with three-decimal rounding; tracker display converts pounds back to the chosen unit. The routine migration contract also covers converting existing kilogram values to pounds. No deterministic conversion or validation defect was found in these paths.
- **Focused tests** `npm run test -- src/domain/workouts/calculations.test.ts src/features/workouts/schemas.test.ts src/features/workouts/routine-actions.test.ts src/features/workouts/workout-set-form.test.ts` passed 26/26 across 4 files.
- **Limits** No application source changed, so `npm run verify:release` was not rerun. Persisted load values, effective Auth/RLS, and workout concurrency remain unverified because no disposable local Supabase/Auth stack is available. No database or hosted service was accessed.

## 2027-01-01 Exclude uncompleted exercises from frequency ranking

- **Checkout** Started clean on `main` at `4bedc9c55e90228e8b9369086e72829716f0c6fa`, matching `origin/main`; `.serena/` was not accessed.
- **Finding and fix** Progress analytics added every exercise in a completed workout to “Most frequently trained exercises,” even when it had no completed valid sets, allowing zero-session entries into the ranking. The ranking now excludes exercises with no completed-set session.
- **Focused tests** `npm run test -- src/domain/progress/analytics.test.ts src/features/progress/components/progress-dashboard.test.ts` passed 17/17 across 2 files. The analytics fixture includes a completed workout exercise with only an incomplete set and verifies it does not appear.
- **Release verification** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 751 tests across 145 files, Next.js 16.5.3 production build, disposable runner guards 4/4, and production HTTP smoke 25/25. Live Supabase, authenticated browser, and external-provider checks were skipped.
- **Exact-SHA CI** GitHub Actions run `53075723849` passed `npm ci` and `npm run verify:release` on commit `e7242fe16d410ba1126383349b9b620dfaeff4d5`.
- **Limits and next gate** No database or hosted service was accessed. Routine-save and check-in concurrency, active workout exercise-removal races, migration `20261230110000_protect_completed_workout_set_races.sql`, and effective Auth/RLS still require an already available disposable local Supabase/Auth stack; CLI and `psql` are unavailable and port 54321 has no listener.

## 2027-01-01 Review check-in edit and delete versions

- **Checkout** Read-only source audit on clean `main` at `ba8dec2d48c4940ba4cac86810c87490fa7437cf`, matching `origin/main`; `.serena/` was not accessed.
- **Evidence** `ProgressCheckin` has no row-version field. The edit form passes the check-in ID and new values; `update_body_progress_checkin` locks the current weight row but does not compare the version displayed when editing. Delete passes only the ID to `delete_body_progress_checkin`. A stale tab can therefore overwrite or remove a newer check-in.
- **Focused tests** `npm run test -- src/features/progress/checkin-actions.test.ts src/features/progress/checkin-action-safety.test.ts src/features/progress/checkin-schemas.test.ts src/features/progress/components/progress-dashboard.test.ts src/features/profile/profile-data-migration-contract.test.ts` passed 23/23 across 5 files. These validate input, ownership/action wiring, and migration contracts; they do not cover stale concurrent check-in edits or deletion.
- **Blocker** A reliable displayed-version predicate requires a database change and matching RPC/type/UI updates. Supabase CLI and `psql` are unavailable and local port 54321 has no listener. No partial client-only guard or migration was added. No code changed, so `npm run verify:release` was not rerun. No database or hosted service was accessed.

## 2027-01-01 Review Profile target history and Progress dates

- **Checkout** Read-only source audit on clean `main` at `83e62860dbccc5b81b307b13897118b94053208b`, matching `origin/main`; `.serena/` was not accessed.
- **Review** Profile target-history paging is bounded and stable; date-specific target reads use half-open effective intervals in the profile timezone. Profile saves use the authenticated RPC, and check-in saves validate profile-timezone dates and canonical units. Progress reads remain owner-scoped. No source-level target, date, or unit defect was found in these paths.
- **Focused tests** `npm run test -- src/features/profile/actions.test.ts src/features/profile/data.test.ts src/features/profile/schemas.test.ts src/features/profile/target-display.test.ts src/features/progress/data.test.ts src/features/progress/checkin-actions.test.ts` passed 37/37 across 6 files.
- **Limits** Supabase CLI and `psql` are unavailable and local port 54321 has no listener, so effective RLS and persisted RPC behavior remain unverified. No code changed; `npm run verify:release` was not rerun. No database or hosted service was accessed.

## 2027-01-01 Review active workout exercise removal race

- **Checkout** Read-only source audit on clean `main` at `0c6041b85c7c689f34b66e9ca1ace46c3f413652`, matching `origin/main`; `.serena/` was not accessed.
- **Evidence** `removeWorkoutExercise` separately verifies that the workout is active, then deletes the owner-scoped exercise by ID. `workout_sets` are removed by the exercise foreign-key cascade. A set added from another tab after the user's confirmation can therefore be deleted with the exercise; the action has no atomic displayed-set-state predicate.
- **Focused source checks** `npm run test -- src/features/workouts/actions.test.ts src/features/workouts/migration-contract.test.ts src/features/workouts/completed-set-race-migration-contract.test.ts` passed 48/48 across 3 files. These tests cover current ownership, active-workout, and completed-set migration contracts; they do not simulate the concurrent exercise/set deletion race.
- **Blocker** Preventing this race safely needs a transactional database guard or RPC. Supabase CLI and `psql` are unavailable and local port 54321 has no listener. No migration was invented or applied. No code changed, so `npm run verify:release` was not rerun; the last source release gate remains recorded above.

## 2027-01-01 Guard favorite removal against stale portions

- **Checkout** Started clean on `main` at `276da6353461966c5b6c18c607b687e18cede9e7`, matching `origin/main`; `.serena/` was not accessed.
- **Finding and fix** Unfavorite used only account/provider/item identity. A stale Nutrition tab could therefore delete a favorite after another tab changed its default name or portion. Removal now also matches the displayed name, quantity, and unit, requests the deleted row, and reports a refresh conflict when the shown values no longer match.
- **Focused tests** `npm run test -- src/features/nutrition/favorite-food-actions.test.ts src/features/nutrition/favorite-foods-data.test.ts src/features/nutrition/components/favorite-foods.test.ts src/features/nutrition/components/nutrition-layout.test.ts` passed 34/34 across 4 files. Tests assert all displayed-value predicates and no revalidation on a stale no-match.
- **Release verification** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 751 tests across 145 files, Next.js 16.5.3 production build, disposable runner guards 4/4, and production HTTP smoke 25/25. Live Supabase, authenticated browser, and external-provider checks were skipped.
- **Limits and next gate** No database or hosted service was accessed. Supabase CLI and `psql` remain unavailable and local port 54321 has no listener. Workout routine-save atomic version checks, migration `20261230110000_protect_completed_workout_set_races.sql`, and effective Auth/RLS still need an already available disposable local Supabase/Auth stack.

## 2027-01-01 Confirm before clearing routine drafts

- **Checkout** Started clean on `main` at `b896ff2acc8250a66f24d9359d96d3f02123e16d`, matching `origin/main`; `.serena/` was not accessed.
- **Finding and fix** The routine editor's Clear button called `reset()` without asking, so a loaded or edited routine could be discarded with one click. Clear now asks for confirmation and retains the draft when canceled. The existing switch confirmation remains in place.
- **Focused tests** `npm run test -- src/features/workouts/routine-form.test.ts src/features/workouts/components/training-layout.test.ts src/features/workouts/routine-actions.test.ts` passed 33/33 across 3 files. The layout contract checks both switch and clear confirmations.
- **Release verification** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 750 tests across 145 files, Next.js 16.5.3 production build, disposable runner guards 4/4, and production HTTP smoke 25/25. Live Supabase, authenticated browser, and external-provider checks were skipped.
- **Routine-save audit and limits** The sole UI caller passes a routine ID but no displayed version. The `save_workout_routine` invoker RPC scopes its parent update to `auth.uid()` and atomically replaces child exercise rows, but it has no expected-`updated_at` predicate; stale edits can overwrite newer routine data. Supabase CLI and `psql` are unavailable and local port 54321 has no listener, so I did not invent or apply a migration. Runtime routine concurrency, migration `20261230110000_protect_completed_workout_set_races.sql`, and effective Auth/RLS remain unverified on an already available disposable local Supabase/Auth stack.

## 2027-01-01 Protect unsaved routine drafts when switching routines

- **Checkout** Started clean on `main` at `d532a6df7a7a9921b575448702d5ab4781cbda92`, matching `origin/main`; `.serena/` was not accessed.
- **Finding and fix** Switching the routine editor to another saved routine or duplicate silently discarded unsaved name, mode, or exercise edits. The editor now compares its current draft to the loaded baseline and asks before switching when values differ. Unchanged or reverted drafts switch without a prompt; declining preserves the current draft.
- **Focused tests** `npm run test -- src/features/workouts/routine-form.test.ts src/features/workouts/components/training-layout.test.ts src/features/workouts/routine-actions.test.ts` passed 33/33 across 3 files. Coverage checks unchanged, edited, mode-changed, and restored drafts and the switch confirmation.
- **Release verification** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 750 tests across 145 files, Next.js 16.5.3 production build, disposable runner guards 4/4, and production HTTP smoke 25/25. Live Supabase, authenticated browser, and external-provider checks were skipped.
- **Limits and next gate** No database, hosted service, production data, or secrets were accessed. Supabase CLI and `psql` are unavailable and local port 54321 has no listener. Runtime verification of migration `20261230110000_protect_completed_workout_set_races.sql`, effective Auth/RLS, and saved-routine atomic version checks remains blocked on an already available disposable local Supabase/Auth stack.

## 2027-01-01 Show completed workout history read-only

- **Checkout** Started clean on `main` at `2929e478709be4ed1c7fe245c7bfa5cdd7a15d44`, matching `origin/main`; `.serena/` was not accessed.
- **Finding and fix** The completed workout history card said “Review and edit recorded sets” and exposed save/delete controls, while both server actions require an in-progress workout and the migration rehearsal checklist requires completed set update/delete attempts to leave rows intact. History set editors now render disabled values and completion status without save/delete controls; active workout editing remains available.
- **Focused tests** `npm run test -- src/features/workouts/components/training-layout.test.ts src/features/workouts/actions.test.ts` passed 39/39 across 2 files. The layout contract covers the history label, read-only editor prop, blocked form submission, and hidden destructive/save actions.
- **Release verification** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 745 tests across 145 files, Next.js 16.5.3 production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase, authenticated browser, and external providers were skipped.
- **Limits and next gate** No database or hosted service was accessed. Runtime migration and Auth/RLS verification remain blocked. Source review still shows saved workout routine edits update by ID and owner without a displayed-version predicate; correcting that requires an RPC migration and disposable database verification. Supabase CLI and `psql` are unavailable and local port 54321 has no listener.

## 2027-01-01 Guard schedule removal against stale confirmations

- **Checkout** Started clean on `main` at `f9203560a12a74149f2e2a9f566a82fb4cc26de7`, matching `origin/main`; `.serena/` was not accessed.
- **Finding and fix** Schedule removal previously checked entry ID, owner, and absence of a linked workout, but ignored the date, kind, and skipped state shown when the confirmation opened. A stale tab could remove an entry that another tab had moved or skipped. The confirmation now forwards those displayed values, the server validates them, and the delete predicate matches them alongside the existing ownership/link guards. Stale no-match results ask the user to refresh.
- **Focused tests** `npm run test -- src/features/workouts/schedule-actions.test.ts src/features/workouts/components/training-schedule.test.ts` passed 13/13 across 2 files. Tests cover displayed-state predicates, reschedule protection, stale delete conflict, and no refresh on conflict.
- **Release verification** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 744 tests across 145 files, Next.js 16.5.3 production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase, authenticated browser, and external providers were skipped.
- **Limits and next gate** No database or hosted service was accessed. The workout routine edit RPC still lacks an atomic displayed-version check and needs a migration. Supabase CLI and `psql` are unavailable and local port 54321 has no listener, so runtime migration/Auth/RLS verification remains blocked.

## 2027-01-01 Guard schedule moves against stale dates

- **Checkout** Started clean on `main` at `4cafe21533017b71fff1fdb7f6c2aebf79a2ba4d`, matching `origin/main`; `.serena/` was not accessed.
- **Finding and fix** Rescheduling a workout or rest day checked the owner and active state but did not check the date displayed in the editor. A stale tab could overwrite a more recent reschedule. The move action now requires the displayed previous local date and conditions its update on that date, active state, entry ID, and owner. A stale no-match asks the user to refresh.
- **Focused tests** `npm run test -- src/features/workouts/schedule-actions.test.ts src/features/workouts/components/training-schedule.test.ts` passed 11/11 across 2 files. Tests verify the previous-date predicate and the stale no-match path.
- **Release verification** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 742 tests across 145 files, Next.js 16.5.3 production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase, authenticated browser, and external providers were skipped.
- **Limits and next gate** No database or hosted service was accessed. Source review also found that editing a saved workout routine updates it by ID and owner without a displayed-version predicate; closing that separate stale-edit race requires an RPC migration. Supabase CLI and `psql` are absent and local port 54321 has no listener, so no migration/runtime test was attempted. Effective Auth/RLS and the existing completion-race migration remain blocked as well.

## 2027-01-01 Guard routine deletion against stale views

- **Checkout** Started clean on `main` at `6dadddd5fb28db0fa2441e72b8f9a81ac6907880`, matching `origin/main`; `.serena/` was not accessed.
- **Finding and fix** Workout routine deletion previously matched only routine ID and owner. A stale delete confirmation could remove a routine after another tab saved changes. The routine list now loads `updated_at`, the delete request includes the displayed timestamp, and the server delete predicate checks it alongside ID and owner. Stale no-match results ask the user to refresh; no migration is needed because the table already has an `updated_at` trigger.
- **Focused tests** `npm run test -- src/features/workouts/routine-actions.test.ts src/features/workouts/routine-data.test.ts` passed 12/12 across 2 files. Coverage checks the selected version, owner/version delete predicate, stale no-match, and missing-version rejection before client creation.
- **Release verification** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 740 tests across 145 files, Next.js 16.5.3 production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase, authenticated browser, and external providers were skipped.
- **Limits and next gate** No database or hosted service was accessed. Migration application and effective Auth/RLS verification remain unverified without an already available disposable local Supabase/Auth stack.

## 2027-01-01 Guard meal-plan removal against stale views

- **Checkout** Started clean on `main` at `24ed8e8846e8c6d8d9766afbf24bdd6a9d155c81`, matching `origin/main`; `.serena/` was not accessed.
- **Finding and fix** The plan editor already compared the displayed date, meal type, and serving count before updating, but removal used only plan ID and owner. A stale planner view could delete a plan another tab had rescheduled. The remove button now forwards those displayed values, the action validates them before auth/client access, and the delete predicate includes them. A stale no-match returns a refresh message. The existing meal-plan schema has no `updated_at` column, so this uses fields already present without a migration.
- **Focused tests** `npm run test -- src/features/nutrition/meal-plan-actions.test.ts` passed 7/7. Coverage verifies the owner and displayed-value predicates, stale conflict without revalidation, database-error handling, and rejection of missing displayed values before client creation.
- **Release verification** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 738 tests across 145 files, Next.js 16.5.3 production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase, authenticated browser, and external providers were skipped.
- **Limits and next gate** No database or hosted service was accessed. Auth/RLS integration and migration application remain unverified because no already available disposable local Supabase/Auth stack is reachable.

## 2027-01-01 Recheck public account-form layout

- **Checkout** Read-only audit on clean `main` at `ff5d3827f0e26df1d8b97c789ae9b9260c3be234`, matching `origin/main`; `.serena/` was not accessed.
- **Observed layout** Started the already-built app on loopback `127.0.0.1:3000` with synthetic public Supabase placeholders. Local Playwright/Chromium loaded `/login`, `/register`, and `/forgot-password` at 390×844 and 1440×900: all returned 200, had their expected headings and labeled email/password fields, and had no horizontal overflow. Inspected the 390 px login screenshot; no visual defect was reproduced. Request capture showed no off-origin requests; no form was submitted.
- **Limits** The shared desktop control call failed with `the gaas-browser node_repl sandbox cannot be disabled`; the audit used installed local headless Chromium instead. It does not verify signed-in flows, actual Auth, cross-browser/device behavior, or the remaining local pixel matrix. No app code changed, so `npm run verify:release` was not rerun. No database, hosted service, provider, production data, or secret was accessed.

## 2027-01-01 Reject stale completed-workout renames

- **Checkout** Started clean on `main` at `b7aaddcae277c36fe5a5521e99d45aaed11732a6`, matching `origin/main`; `.serena/` was not accessed.
- **Finding and fix** Completed-workout rename submissions previously scoped to workout ID, owner, and status but not the row version shown in the history card. A stale tab could overwrite a newer workout name. The client now forwards `updated_at`, the server schema requires a valid offset timestamp, and the update predicate includes that displayed version. A no-match result asks the user to refresh.
- **Focused tests** `npm run test -- src/features/workouts/actions.test.ts src/features/workouts/schemas.test.ts` passed 32/32 across 2 files. The action regression verifies the timestamp predicate and stale-conflict behavior without revalidating history.
- **Release verification** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 737 tests across 145 files, Next.js 16.5.3 production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase, authenticated browser, and external providers were skipped.
- **Limits and next gate** No database, provider, hosted service, or production data was accessed. The completed-workout race migration and effective Auth/RLS behavior remain unverified because no already available disposable local Supabase/Auth stack is reachable; do not apply migrations to hosted data.

## 2027-01-01 Guard food-log deletion against stale views

| Check | Result |
| --- | --- |
| Checkout | Started clean on `main` at `4fe976e5cc4c257f571da02445212667b5ab862d`, matching `origin/main`; `.serena/` was not accessed. |
| Finding and fix | Food-log deletion now requires the displayed `updated_at` value and uses it in the owner-scoped delete predicate, preventing a stale view from deleting a row edited elsewhere. |
| Focused tests | Nutrition actions, schemas, and layout suites passed 50/50 across 3 files. Tests cover version forwarding, missing-version rejection before auth/client creation, and no refresh when the stale delete matches no row. |
| `npm run verify:release` | Passed with synthetic loopback URL/key: lint, typecheck, 736 tests across 145 files, Next.js 16.5.3 production build, runner guards 4/4, and production HTTP smoke 25/25. |
| Runtime boundary | No database or provider request was made. Effective RLS and authenticated deletion behavior remain unverified. |

## 2027-01-01 Recalculate nutrition totals when editing log quantity

| Check | Result |
| --- | --- |
| Checkout | Started clean on `main` at `7b8b3386dfa96a0cae3f19f5f6204e504a004b7a`, matching `origin/main`; `.serena/` was not accessed. |
| Finding and fix | Quantity edits now recompute calories and macros from the immutable saved basis snapshot instead of retaining totals from the old quantity. The row read and final update both scope by owner and displayed `updated_at` version. |
| Focused tests | Nutrition action, layout, and nutrient calculation suites passed 55/55 across 3 files. The action test proves the 100 g basis totals scale to the new 250 g quantity. |
| `npm run verify:release` | Passed with synthetic loopback URL/key: lint, typecheck, 731 tests across 145 files, Next.js 16.5.3 production build, runner guards 4/4, and production HTTP smoke 25/25. |
| Runtime boundary | No database or provider request was made. Effective RLS and authenticated persisted nutrition edits remain unverified. |

## 2027-01-01 Require displayed version when editing custom foods

| Check | Result |
| --- | --- |
| Checkout | Started clean on `main` at `0caf99dd352fda2ebdb53429e6eb6b7465412f17`, matching `origin/main`; `.serena/` was not accessed. |
| Finding and fix | Custom-food edits now require the displayed `updated_at` value and include it in the owner-scoped update predicate. Missing versions fail before auth or database client creation. |
| Focused tests | Nutrition action, schema, and layout suites passed 45/45 across 3 files, covering version scoping and client forwarding. |
| `npm run verify:release` | Passed with synthetic loopback URL/key: lint, typecheck, 731 tests across 145 files, Next.js 16.5.3 production build, runner guards 4/4, and production HTTP smoke 25/25. |
| Runtime boundary | No database or provider request was made. Effective RLS and authenticated custom-food persistence remain unverified. |

## 2027-01-01 Require displayed version when editing food logs

| Check | Result |
| --- | --- |
| Checkout | Started clean on `main` at `46e2db89eda696adc2204433f11879449fd3b151`, matching `origin/main`; `.serena/` was not accessed. |
| Finding and fix | Food-log quantity and meal-type updates now require the displayed `updated_at` version and condition the owner-scoped update on it, preventing stale tabs from overwriting newer edits. |
| Focused tests | Nutrition action, schema, and layout suites passed 43/43 across 3 files. Tests cover timestamp predicates, missing-version rejection before auth/client creation, and client forwarding. |
| `npm run verify:release` | Passed with synthetic loopback URL/key: lint, typecheck, 729 tests across 145 files, Next.js 16.5.3 production build, runner guards 4/4, and production HTTP smoke 25/25. |
| Runtime boundary | No database or provider request was made. Authenticated persisted edits and effective RLS remain unverified. |

## 2027-01-01 Require displayed version when saving workout sets

| Check | Result |
| --- | --- |
| Checkout | Started clean on `main` at `eaeb033cce7c5ba92a2345c669dee8ce7b6fb394`, matching `origin/main`; `.serena/` was not accessed. |
| Finding and fix | Workout-set saves now require the version timestamp shown by the client and use it directly in the conditional update, so missing-version requests cannot fall back to a fresh database timestamp and overwrite newer edits. |
| Focused tests | Workout actions, schemas, and set-form suites passed 34/34 across 3 files. Missing-version rejection is asserted before auth and database client creation. |
| `npm run verify:release` | Passed with synthetic loopback URL/key: lint, typecheck, 728 tests across 145 files, Next.js 16.5.3 production build, runner guards 4/4, and production HTTP smoke 25/25. |
| Runtime boundary | No database or provider request was made. Effective RLS, authenticated persisted edits, and completed-workout race migration behavior remain unverified. |

## 2027-01-01 Review workout rest-timer persistence

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `106ea5d84e5180e97ec5400a30c4a8dbb5dabac6`, matching `origin/main`; `.serena/` was not accessed. |
| Source review | No deterministic defect found in per-workout session storage, restoration, page-resume expiry, or stale-deadline completion guard. No application source changed. |
| Focused tests | Rest-timer store, domain timer, and workout calculation suites passed 24/24 across 3 files. Browser storage was mocked. |
| Runtime boundary | No physical device, authenticated browser, database, provider, hosted service, or production data was used. The local completed-workout race migration gate remains blocked by unavailable Supabase CLI/`psql` and no running Docker containers. |

## 2027-01-01 Guard meal-plan week-copy dates before I/O

| Check | Result |
| --- | --- |
| Checkout | Started clean on `main` at `725fd80face2119253a37f76454607a49bdb192b`, matching `origin/main`; `.serena/` was not accessed. |
| Focused tests | `meal-plan-copy.test.ts` passed 11/11. Added coverage verifies impossible week-copy dates fail before auth and Supabase client creation; no application behavior changed. |
| `npm run verify:release` | Passed with synthetic loopback URL/key: lint, typecheck, 727 tests across 145 files, Next.js 16.5.3 production build, runner guards 4/4, and production HTTP smoke 25/25. |
| Runtime boundary | Supabase CLI and `psql` are unavailable and Docker has no running containers. The completed-workout race migration was not applied or tested; no hosted service or production data was accessed. |

## 2027-01-01 Validate estimated-meal dates before I/O

| Check | Result |
| --- | --- |
| Checkout | Started clean on `main` at `465b172e17aa638a4b563d9bdfcb213972fb8553`, matching `origin/main`; `.serena/` was not accessed. |
| Finding and fix | Estimated-meal schema now rejects impossible dates through shared `isValidLocalDate` before authentication/profile reads; action-level date checks remain. |
| Focused tests | Estimated-meal action and nutrition schema suites passed 11/11; the invalid-date test confirms no auth or Supabase client call. |
| `npm run verify:release` | Passed with synthetic loopback URL/key: lint, typecheck, 726 tests across 145 files, Next.js 16.5.3 production build, runner guards 4/4, and production HTTP smoke 25/25. |
| Runtime boundary | No database or provider request was made. Authenticated estimated-meal persistence and effective RLS remain unverified without disposable local Supabase/Auth. No hosted service or production data was accessed. |

## 2027-01-01 Cover unsupported aggregate nutrition fallback

| Check | Result |
| --- | --- |
| Checkout | Started clean on `main` at `f3b9b28190c836c98027fbee688bbcdaa126b387`, matching `origin/main`; `.serena/` was not accessed. |
| Synthetic fixture | Added an `as_prepared` aggregate plus ordinary per-100-g label fixture. Adapter fallback resolves the as-sold label values and does not consume the unsupported aggregate. No provider request occurred. |
| Focused tests | `providers.test.ts` passed 25/25. |
| `npm run verify:release` | Passed with synthetic loopback URL/key: lint, typecheck, 725 tests across 145 files, Next.js 16.5.3 production build, runner guards 4/4, and HTTP smoke 25/25. |
| Limits | Live Open Food Facts behavior and overall nutrition/serving-field completeness remain unverified. No hosted service or production data was accessed. |

## 2027-01-01 Tighten unavailable-equipment phrase checks

| Check | Result |
| --- | --- |
| Checkout | Started clean on `main` at `2f10e69aa3b2fd38cdaf4e500ba4c3a0598d0aa7`, matching `origin/main`; `.serena/` was not accessed. |
| Finding and fix | The recommendation equipment gate missed `is unavailable` and `isn't available`. It now excludes equipment for those phrases as well as `is/are not available`; provider responses using excluded catalog equipment fail the existing validation. |
| Focused tests | AI intelligence suite passed 8/8 with a mocked provider, including unavailable, contraction, and not-available cases. No OpenAI request or database context load occurred. |
| `npm run verify:release` | Passed with synthetic loopback URL/key: lint, typecheck, 724 tests across 145 files, Next.js 16.5.3 production build, runner guards 4/4, and production HTTP smoke 25/25. |
| Limits | Broader natural-language equipment matching still needs evaluation. Hosted AI settings, live provider behavior, and database/Auth runtime remain unverified. No hosted service or production data was accessed. |

## 2027-01-01 Cover barcode camera error cleanup

| Check | Result |
| --- | --- |
| Checkout | Started clean on `main` at `2d797d13b2928c04dd459a37274df57bb1fa3ed3`, matching `origin/main`; `.serena/` was not accessed. |
| Focused tests | Barcode scanner and camera feedback suites passed 9/9. New cases assert stream tracks stop and `video.srcObject` clears after playback and detector failures. All device behavior was mocked. |
| `npm run verify:release` | Passed with synthetic loopback URL/key: lint, typecheck, 724 tests across 145 files, Next.js 16.5.3 production build, runner guards 4/4, and production HTTP smoke 25/25. |
| Runtime boundary | No camera, external provider, database, or hosted service was contacted. Device-specific camera behavior remains unverified. |

## 2027-01-01 Report omitted meal-description ingredients

| Check | Result |
| --- | --- |
| Checkout | Started clean on `main` at `a46c66ee8f22948c185fdd58b77e50ab8cb10963`, matching `origin/main`; `.serena/` was not accessed. |
| Finding and fix | Parser previously truncated after 12 ingredients without feedback. Parsing now retains all items; review remains capped at 12, but reports the omitted count and clears the notice when the input changes. |
| Focused tests | Food-description parser and feedback contract suites passed 5/5 across 2 files. |
| `npm run verify:release` | Passed with synthetic loopback URL/key: lint, typecheck, 722 tests across 145 files, Next.js 16.5.3 production build, runner guards 4/4, and production HTTP smoke 25/25. |
| Runtime boundary | No provider, browser, or DB request was made. Authenticated nutrition persistence and effective RLS still need an available disposable local Supabase/Auth stack with synthetic accounts. No hosted service or production data was accessed. |

## 2027-01-01 Cover routine exercise filtering

| Check | Result |
| --- | --- |
| Checkout | Started clean on `main` at `7ca8c6eea7e3c3f7866bd5f82e0fd647d857b7df`, matching `origin/main`; `.serena/` was not accessed. |
| Focused tests | `routine-exercise-options.test.ts` passed 4/4 for search normalization, combined filters, selected source/id pairs, and unfiltered results. |
| `npm run verify:release` | Passed with synthetic loopback URL/key: lint, typecheck, 720 tests across 144 files, Next.js 16.5.3 production build, disposable runner guards 4/4, and production HTTP smoke 25/25. |
| Runtime boundary | Effective RLS, authenticated routine persistence, and signed-in browser behavior remain unverified without a disposable local Supabase/Auth stack. No hosted service or production data was accessed. |

## 2027-01-01 Cover pre-hydration theme selection

| Check | Result |
| --- | --- |
| Checkout | Started clean on `main` at `598c06df5d28bfb478528fe15d007ab0d27d9494`, matching `origin/main`; `.serena/` was not accessed. |
| Focused tests | Root layout and theme provider suites passed 17/17 across 2 files. The test executes the emitted bootstrap script against synthetic browser globals for defaults, supported themes, legacy values, invalid storage, and storage exceptions. |
| `npm run verify:release` | Passed with synthetic loopback Supabase URL/key: lint, typecheck, 716 tests across 143 files, Next.js 16.5.3 production build, disposable runner guards 4/4, and production HTTP smoke 25/25. An initial run without public config stopped at build with `SupabaseConfigurationError`; no hosted config was used. |
| Limits | No browser rendering, authenticated session, live Supabase, or provider checks were run. No hosted service or production data was accessed. |

## 2027-01-01 Recheck disposable verification guards

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `332329c63155a809c70f528eae691edeef9e7307`, matching `origin/main`; `.serena/` was not accessed. |
| Runner review | Requires explicit disposable opt-in, exact `127.0.0.1:54321`, and public/anon key; service-role key is separately validated for deletion lifecycle. Requests reject off-origin URLs and redirects and time out after 10 seconds. Live release preflight checks Auth locally before integration. No defect found. |
| Checks | `node --check scripts/verify-release.mjs` passed; disposable runner tests passed 4/4 with mocks and synthetic keys. No service request was made. |
| Runtime boundary | Supabase CLI and `psql` unavailable; Docker has no running containers; port 54321 closed. Hosted and production services were not accessed. |

## 2027-01-01 Recheck authenticated request boundary

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `1a82551272c62c876808afd64191facbfb53e47e`, matching `origin/main`; `.serena/` was not accessed. |
| Source review | The shared authenticated layout defers user lookup to the request-time Suspense boundary. Missing sessions redirect; other auth failures propagate. The six page routes retain explicit server user checks. No deterministic source defect was found. |
| Focused tests | Request-time boundary, boundary component, and app-shell suites passed 10/10 across 3 files. |
| Runtime boundary | This is a source-contract review. Signed-in streaming, redirect behavior, and effective RLS remain unverified without a disposable local Supabase/Auth stack and browser session. No hosted service or production data was accessed. |

## 2027-01-01 Review profile save and measurement boundaries

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `76f777e33d21dee6d5ab3c9a888b6104f3690f4d`, matching `origin/main`; `.serena/` was not accessed. |
| Source review | Profile writes validate input, authenticate server-side, and use `save_profile_and_goals`; profile/target reads include the user ID; history paging is bounded; display-unit conversion retains canonical metric values. No deterministic source defect was found. |
| Focused tests | Profile action-safety, measurement-form, data, and action suites passed 22/22 across 4 files; profile-wizard component suite passed 3/3. |
| Runtime boundary | `supabase` CLI and `psql` are unavailable. Docker is installed with no running containers; port 54321 is closed. No hosted service or production data was accessed. |

## 2027-01-01 Review calendar journey boundaries

| Check | Result |
| --- | --- |
| Checkout | Started clean on `main` at `65fffe9c557989488ae2f348773934c5dd6b4350`, matching `origin/main`; `.serena/` was not accessed. |
| Source review | Calendar queries filter by authenticated user. Nutrition retains local-date semantics; completed workouts and measurements use the profile timezone for visible-window bounds and local-day grouping. Schedule reads are window bounded. Query failures/caps produce partial-results feedback, while profile loading fails with an alert. No deterministic source defect was found. |
| Focused tests | `npm run test -- src/features/calendar/calendar-window.test.ts src/features/calendar/calendar-page-feedback.test.ts` passed: 5 tests across 2 files. |
| Runtime boundary | Effective RLS and authenticated persisted calendar reads remain unverified because no disposable local Supabase/Auth stack is available. No hosted service or production data was accessed. |

## 2027-01-01 Review meal-plan conversion boundary

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `52364c98234f7eec2531f4615afefac725754dcb`, matching `origin/main`. `.serena/` was not accessed. |
| Source review | The invoker RPC derives the user from `auth.uid()`, claims a nonfuture owned plan with `DELETE ... RETURNING`, and writes scaled food logs in the same function transaction. The action validates input/authentication and invalidates related views only after RPC success. No source defect was found. |
| Focused suites | `npm run test -- src/features/nutrition/meal-plan-actions.test.ts src/features/nutrition/meal-plan-copy.test.ts src/features/nutrition/meal-plans-data.test.ts src/features/nutrition/meal-plan-table-migration-contract.test.ts` passed 25/25 across 4 files. |
| Runtime boundary | The disposable integration script's concurrent copy/convert scenarios were not executed. Authenticated persistence and effective RLS remain unverified without a disposable local Supabase/Auth stack with synthetic users. No hosted service or production data was accessed. |

## 2027-01-01 Recheck dependency release health

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `d17d2615a09d4f8137ad1eb51c936f92dc8347f9`, matching `origin/main`. `.serena/` was not accessed. |
| `npm audit --no-fund` | Passed: 0 vulnerabilities. |
| `npm audit --omit=dev --no-fund` | Passed: 0 production dependency vulnerabilities. |
| `npm ls --depth=0` | Passed; all declared top-level dependencies are present. No package or lockfile was changed, and no package was installed. |
| Scope | No hosted service, production data, or external application provider was contacted. The database/Auth migration runtime gate remains open. |

## 2027-01-01 Close workout set insert race; recheck food-search limits

| Check | Result |
| --- | --- |
| Workout race change | The completed-workout guard previously covered set updates/deletes only. Added `20261230120000_protect_workout_set_insert_races.sql`, which attaches the locked parent-state trigger to inserts too and selects the parent by the inserted row's owner/exercise. The earlier migration remains unchanged. Added contract assertions, a concurrent insert/finish request smoke case, and a deterministic sequential assertion that an insert after completion is rejected. The REST request smoke case does not establish exact database commit order. |
| Open Food Facts official docs | The docs website returned HTTP 403 here. Read the current official server repository's `docs/api/index.md` and `docs/api/ref-cheatsheet.md` via GitHub. They confirm 10 search requests/minute/IP, warn against typeahead, and say v2/v3 server search lacks full-text while legacy `/cgi/search.pl` supports keyword search and is not recommended for new integrations. No provider endpoint was contacted. |
| Deployed-source behavior review | ATHLEAT search is submit-based, aborts superseded requests, cancels queued work before provider fetch, caches successful normalized queries for five minutes, paces upstream requests by 6.1 seconds per process, and uses a 60-second cooldown after 429/503. Fifteen distinct requests queue over about 85.4 seconds. Per-process pacing does not coordinate multiple instances sharing one egress IP and cannot guarantee provider compliance across a deployment. The API usage form and owner ODbL/attribution decision remain open. |
| Focused tests | Workout migration contract suites passed 20/20. `node --check tests/integration/supabase-phase03.mjs` passed. The integration script was not run against any database. |
| `npm run verify:release` | Passed lint, TypeScript, 707 tests across 143 files, Next.js 16.5.3 build, disposable runner guards 4/4, and production HTTP smoke 25/25. Live Supabase, signed-in browser, and provider checks were skipped. |
| Limits | Supabase CLI and `psql` are unavailable, Docker has no running containers, and port 54321 is closed. The migration's runtime race behavior remains unverified. No hosted service or production data was accessed. |

## 2027-01-01 Current main release gate

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `f98228ef171756077cbcee7084f1a67609765d22`, matching `origin/main` before this report update. `.serena/` was not accessed. |
| `npm run verify:release` | Passed lint, TypeScript, 706 tests across 143 files, Next.js 16.5.3 production build, disposable runner guards 4/4, and production HTTP smoke 25/25, using synthetic loopback-only public Supabase placeholders. |
| Generated type cache | The initial typecheck failed because ignored `.next/dev/types` still named a removed temporary route. A production build regenerated these generated route types, and the subsequent full release gate passed. No tracked source changed. |
| Exact-SHA CI | [Run 53053273928](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53053273928) passed on exact SHA `f98228ef171756077cbcee7084f1a67609765d22`. |
| Skipped gates | Runner skipped live Supabase, authenticated browser, and external providers. No hosted service or production data was accessed. Disposable local database/CLI remains unavailable. |

## 2027-01-01 Training and Progress calculation review

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `47220d3854ab7dcaadbb1b3576ef3012b1a08195`, matching `origin/main`. `.serena/` was not accessed. |
| Focused workout and Progress suites | `npm run test -- src/domain/workouts/calculations.test.ts src/domain/progress/analytics.test.ts src/features/workouts/components/workout-dashboard-summary.test.ts src/features/progress/components/progress-dashboard.test.ts` passed 29/29 across 4 files. |
| Review outcome | Existing tests cover session/set eligibility, bodyweight and external-load accounting, workout-local dates, progression summaries, and dashboard/report output. No defect or missing contract was identified; no application source or test changed. |
| Runtime boundary | No workout completion action was invoked. Supabase CLI and `psql` are unavailable, port 54321 is closed, and Docker has no running containers. Migration `20261230110000_protect_completed_workout_set_races.sql`, Auth/RLS, and persisted workout-to-Progress behavior remain unverified. No hosted service or production data was accessed. |

## 2027-01-01 Exercise Nutrition search and logging draft

- **Checkout** Clean `main` at `86bee5d962afd8d9c23cb35545ac3f84160ee13f`, matching `origin/main`.
- **Loopback browser evidence** A temporary public harness rendered the actual `NutritionTracker` with fixed synthetic props and intercepted every Nutrition search/detail request locally. Search for rice returned one result; a subsequent egg search replaced it. Selecting rice showed its 90 g detail default; after changing the draft to 180 g and `snack`, selecting egg replaced the selection and used its own 50 g default while retaining `snack` and the historical date `2026-12-30`. A mocked 503 for beans cleared the stale egg selection; retry returned beans at its 120 g detail default and kept the same date/category.
- **Focused source test** `npm run test -- src/features/nutrition/components/nutrition-layout.test.ts` passed 23/23.
- **Limits and cleanup** The browser harness did not submit “Confirm and log food”, so this is UI draft evidence only, not persistence or Auth/RLS verification. No external origin, provider, hosted service, database, production data, or secret was accessed. Temporary route, harness, and auth exception were removed and the local server stopped. No app defect or lasting source change was found.

## 2027-01-01 Recheck Nutrition thumbnail failure and dev startup

- **Checkout** Clean `main` at `44926496d92e58ea571f5f34f2d38932c26d6b71`, matching `origin/main`.
- **Loopback browser result** Started Next.js on `127.0.0.1:3610`; a temporary harness imported the actual `FoodThumbnail` component. Playwright mocked the first same-origin image as HTTP 504 and a replacement same-origin PNG as a valid 1×1 image. The first render replaced the broken image with the utensils placeholder; changing the keyed source rendered the replacement image without retaining the failed state. No non-loopback request occurred.
- **Focused test** Existing `npm run test -- src/features/nutrition/components/nutrition-layout.test.ts` passed 23/23. That suite checks error-handler and fallback markup wiring.
- **Cleanup and limits** Removed the temporary route, test script, component export, and auth exception; stopped the dev server. The worktree remained clean. No provider, database, hosted service, production data, or secret was accessed. This does not verify authenticated development routes or a signed-in Nutrition journey.

## 2027-01-01 Correct current migration-chain guidance

- **Finding** `docs/LOCAL_MIGRATION_VERIFICATION.md`, `docs/KNOWN_ISSUES.md`, and `docs/DEVELOPMENT_ROADMAP.md` described the historical 27-file SQL rehearsal as current. The repository has 29 migrations, with workout set protections `20261230100000` and `20261230110000` added after that rehearsal.
- **Change** Updated current file counts, documented both newest migrations, and clarified that no full-chain database run covers all 29 files. The migration guide now gives the current expected CLI migration-list endpoint while identifying the unavailable runtime check.
- **Verification limits** Source-only review; no SQL was applied. Supabase CLI and `psql` are unavailable, Docker has no running containers, and port 54321 has no listener. No hosted database or production data was accessed.

## 2027-01-01 Pin CI actions to release commits

- **Verified refs** Fetched the current lightweight release tags and inspected their action metadata: `actions/checkout` v7.0.1 resolves to `3d3c42e5aac5ba805825da76410c181273ba90b1`; `actions/setup-node` v7.2.0 resolves to `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`. The workflow now pins both full commit SHAs while retaining readable version comments.
- **Guard** Added `src/lib/ci-workflow-contract.test.ts`, which fails if external workflow action references are not the reviewed exact SHAs. Focused test passed 1/1. Node YAML parsing confirmed the release-verification job remains present.
- **Release gate** On the working tree based on clean `main` `2d360d794840192621f9a3d4bef4e6a30e43ffcd`, `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 706 tests across 143 files, Next.js 16.5.3 build, disposable runner guards 4/4, and production HTTP smoke 25/25. Live Supabase, signed-in browser, and provider checks were skipped.
- **Next gate** The local Supabase CLI/database is unavailable, so migration `20261230110000_protect_completed_workout_set_races.sql` and authenticated integration remain blocked. No hosted service, production data, provider, or secret was accessed.

## 2027-01-01 Launch disclosure audit and release recheck

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `b87b8669a4e62ce3c7157b129d661743de85f557`, matching `origin/main`; `.serena/` was not accessed. |
| Ownership and public routes | README confirms no license file/metadata and no owner-selected license. No public privacy, terms, support, or contact route/file was found in the source/docs scan. No legal text or license was added. |
| Privacy/data source review | `docs/PRIVACY_DATA_MAP.md` labels itself an internal inventory, not a public privacy policy. Source documents optional OpenAI data flows and client-memory-only conversations; Nutrition renders saved attribution. The seven-day deletion recovery and external purge scheduler are described, but exact deletion completion and provider/hosting/email/backup/log retention are not established. |
| Launch blockers | Owner must choose/approve license and jurisdiction, provide a service/privacy contact, approve public privacy/terms/retention/deletion and AI-sharing disclosures, and confirm production provider/hosting/email/backup/log settings. Open Food Facts production use also needs its documented API usage form and an owner decision on ODbL/attribution obligations. |
| `npm run verify:release` | Passed lint, typecheck, 705 tests across 142 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback-only public Supabase placeholders. |
| Skipped gates | Runner skipped live Supabase, authenticated browser, and external providers. No hosted service, production data, provider, or secret was accessed. Disposable local database/CLI remains unavailable. |

## 2027-01-01 Public, PWA, and callback readiness

| Check | Result |
| --- | --- |
| Checkout and cleanup | Clean `main` at `911daac0d2eb2e0a2908d69512642e259966dd8c`, matching `origin/main`. Temporary production servers were stopped and their loopback ports are closed. `.serena/` was not accessed. |
| Production build | `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run build` passed. The placeholders were synthetic and loopback-only. |
| Repository responsive smoke | `ATHLEAT_VISUAL_URL=http://127.0.0.1:3528 ATHLEAT_PLAYWRIGHT_ROOT=/opt/codex/cua_node/lib/node_modules ATHLEAT_CHROMIUM_EXECUTABLE=/usr/bin/chromium node tests/e2e/responsive-local.mjs` passed 72 public viewport/theme/route combinations. |
| Additional Chromium check | 36 public layouts across 320/390/768/1280 px and three themes; 7 protected-route unauthenticated redirects; ATHLEAT manifest, favicon, and 192/512 icons. Result: 0 console errors, 0 page errors, 0 unexpected failed requests, and 0 non-loopback requests allowed. `ERR_ABORTED` from expected navigation cancellation was excluded. |
| Production HTTP smoke | `node tests/integration/production-http-smoke.mjs` passed all 25 checks: public login/forgot/reset/callback responses, protected redirects, unauthenticated APIs, cron method/auth gate, manifest, offline page, service worker, favicon, and both icon sizes. |
| PWA runtime | `tests/e2e/pwa-offline-local.mjs` passed. Additional loopback-only Playwright verified active/controller state, ATHLEAT manifest and 192/512 icons, offline fallback on `/register`, and an update activation using a harmless query-versioned service-worker response. After `GET /api/account/export?kind=account` returned 401 with `private, no-store`, Cache Storage contained only `/offline.html`. No non-loopback request was allowed. |
| Auth callback source and tests | Confirmed safe-relative target filtering, 2,048-character code bound before Supabase initialization, generic failure redirect, and `private, no-store` on callback redirects. `npm run test -- src/app/auth/callback/route.test.ts src/lib/auth/route-policy.test.ts` passed 20/20 with mocked Supabase. No Auth exchange was performed. |
| Dependency baseline | `npm audit --no-fund` and `npm audit --omit=dev --no-fund` each reported 0 vulnerabilities; `npm ls --depth=0` passed. No install, manifest change, or lockfile change occurred. |
| Disposable database gate | `supabase` and `psql` are unavailable, `docker ps` returned no containers, and `ss -ltn` showed no listener on port 54321. Migration/Auth/RLS runtime checks remain blocked; no services or tools were started or installed. |
| Production runbook audit | The configured production variables match source references, including the legacy Supabase key alternative, optional provider settings, and account-purge controls. The runbook labels service credentials server-only and gives the purge schedule disabled-by-default. No secret values or hosted settings were accessed. |
| Release-runner safety | Source review confirmed that live mode requires explicit disposable opt-in and the exact loopback URL, validates public/service key roles, rejects off-origin requests and HTTP redirects, while standard mode skips live Supabase and providers. `node --test tests/integration/disposable-supabase.test.mjs` passed 4/4 with mocked fetch. No service or environment value was accessed. |
| Exact-SHA CI | GitHub Actions [run 53047827437](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53047827437) passed `npm run verify:release` on `d0983d5ac35d0645ed66584d67868b6ffffd107f`. |
| Public auth form runtime | Loopback-only Playwright verified login keyboard focus order and invalid-input feedback for login, registration, and password recovery. No Auth endpoint or off-origin request occurred; Next.js route-announcer output was excluded from form-error counts. No form defect was reproduced. |
| Outcome and limits | No reproducible public UI/PWA defect was found and no app code changed. Auth forms were not submitted; no real account, hosted Supabase, external provider, or production data was accessed. The API test was unauthenticated, so it does not establish behavior for a signed-in private response. Effective RLS, migration concurrency, and live deployment state remain unverified. |
| Exact-SHA CI | GitHub Actions [run 53046160668](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53046160668) passed `npm run verify:release` on `911daac0d2eb2e0a2908d69512642e259966dd8c`. |

# Testing report

## 2026-12-31 Recheck account export completeness and boundaries

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `0299560c9da2068b4c1cec641451dfbb52214082`, matching `origin/main`; `.serena/` was not accessed. |
| Source review | Confirmed allowlisted kinds/date ranges, session-derived owner filters, cancellation, private no-store and nosniff headers, local-date/timezone bounds, keyset pagination, 10,000-row/16 MiB caps, and CSV formula escaping. The privacy map explicitly documents omission of account-deletion requests and AI quota tables. No defect was reproduced. |
| Focused tests | `npm run test -- src/features/account/data-export.test.ts src/features/account/downloads.test.ts src/app/api/account/export/route.test.ts` passed 23/23. |
| Limits | Mocks do not establish effective RLS, cross-page transaction snapshots, or signed-in browser downloads. No hosted account, database, or secret was accessed. |

## 2026-12-31 Review Intelligence data and failure boundaries

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `8ef5282a26b3bd4d9a1d280fe692969c710fa1c1`, matching `origin/main`; `.serena/` was not accessed. |
| Source review | Auth precedes quota/context/provider work; input is byte/schema bounded; context queries are user-scoped and date-bounded; cancellation reaches the provider; mode-specific context is selected; responses are schema-validated and provider errors are normalized. No source defect was reproduced. |
| Focused tests | Intelligence route, context, service, and OpenAI client suites passed 27/27. Provider requests used mocks; no live OpenAI request or secret value was accessed. |
| Limits | The source intentionally sends selected profile/goal/fitness/nutrition data to the configured AI provider. Owner approval, privacy language, deployed settings, hosted Auth/quota behavior, and live provider operation remain unverified. |

## 2026-12-31 Recheck recurring packaged food search failures

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `edfee943f956c4e1950aac47a941e3f9e59bae42`, matching `origin/main`; `.serena/` was not accessed. |
| Source review | Confirmed normalized success caching, duplicate in-flight coalescing, failed-response retry, 6.1-second per-process pacing, 60-second 429/503 cooldown, queued-request cancellation, and client stale-response invalidation. The outgoing User-Agent identifies `ATHLEAT/0.1.0` and may include configured contact metadata. No code defect was reproduced. |
| Focused tests | Provider, authenticated search-route, and nutrition client-contract suites passed 56/56. All provider results and errors were mocked; 15 distinct search inputs were paced over 85.4 seconds. |
| Limits | No external provider was contacted. These tests do not identify live 502 causes, cross-instance aggregate traffic, or actual deployed User-Agent/contact configuration. No provider policy change was made. |

## 2026-12-31 Audit account deletion and recovery lifecycle

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `c5db85226169fc6b95412d7d07bb00ec3c7227f3`, matching `origin/main`; `.serena/` was not accessed. |
| Source review | Confirmed authenticated/idempotent seven-day requests, owner-scoped cancellation closed at the exact deadline, service-role-only bounded purge, dependency deletion order, timing-safe bearer gate, sanitized no-store response, and visible recovery/export guidance. No source defect was reproduced. |
| Focused tests | Seven account-deletion, cron, export, and route suites passed 44/44. |
| Limits | Supabase CLI and `psql` are unavailable, no Docker containers are running, and loopback 54321 is closed. This pass did not run Auth, RLS, deadline concurrency, or purge integration. Prior synthetic local lifecycle results remain in the historical entries below. No hosted service, production data, or secret was accessed. |

## 2026-12-31 Guard workout trigger privilege scope

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `e527eb36d0eeae9ba23f0a59fb24acac1bef1567` before the change; `.serena/` was not accessed. |
| Change | Added a source-contract assertion that `keep_completed_workout_recorded()` does not declare `SECURITY DEFINER`, retaining its default invoker-scoped execution. |
| Focused test | `npm run test -- src/features/workouts/completed-set-race-migration-contract.test.ts` passed 5/5. |
| Release gate | With `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` and `NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key`, `npm run verify:release` passed lint, typecheck, 705 tests across 142 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks. Live Supabase, authenticated browser, and external providers were skipped. |
| Commit and CI | Commit `b9de4733b336857fa219a104191eb15dc3d8f365` was pushed to `main`; GitHub Actions [run 53042943236](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53042943236) passed on the exact SHA. |
| Limits | `supabase` and `psql` are unavailable, Docker has no running containers, and loopback 54321 is closed. The migration and concurrent update/delete runtime behavior remain unverified. No hosted service, production data, or secret was accessed. |

## 2026-12-31 Recheck tab icon branding

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `9d7f040b265dbfd078282014f4ae3fb08ea64660`, matching `origin/main`. `.serena/` was not accessed. |
| Finding | Root metadata and manifest identify ATHLEAT; icon paths target the checked-in ATHLEAT pulse PNGs, and the 192×192 image visually shows that mark. No app-source or asset reference to MLN was found. No change was warranted. |
| Focused tests | `npm exec vitest -- run src/app/manifest.test.ts src/app/root-layout.test.ts` passed 3/3 across 2 files. |
| CI | GitHub Actions [run 53041522623](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53041522623) passed `npm run verify:release` on exact SHA `9d7f040b265dbfd078282014f4ae3fb08ea64660`. |
| Report commit CI | Report commit `4e1e32e9760d13f7736d95596c00006962037d70` passed GitHub Actions [run 53041990178](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53041990178) on that exact SHA. |
| Limits | Prior local Chromium evidence checks the repository route, not deployed caches or an old dev server. No deployment or hosted service was accessed. |

## 2026-12-31 Protect login retry behavior

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `30f6a5cbf4631111be2d4398d202658b3c9c8bb7`, matching `origin/main`. `.serena/` was not accessed. |
| Coverage addition | Added source contracts for clearing stale callback feedback before sign-in, staying on the form after failed authentication, and redirecting only on successful sign-in. No application source defect was reproduced. |
| Focused tests | `npm exec vitest -- run src/features/auth/components/login-form.test.ts src/features/auth/components/register-form.test.ts src/features/auth/components/password-recovery-contract.test.ts src/app/auth/callback/route.test.ts src/features/auth/schemas.test.ts` passed 17/17 across 5 files. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 704 tests across 142 files, production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase and authenticated browser/external-provider checks were skipped. |
| Commit and CI | Committed and safely pushed as `c7bfd480bba0db5486732b58b985aec47a4def4b`; GitHub Actions [run 53040223030](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53040223030) passed on that exact SHA. |
| Report commit CI | Report commit `ae1f38437f99b7d8e4c25fb051a09ee5c3ebed07` passed GitHub Actions [run 53040444727](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53040444727) on that exact SHA. |
| Latest report commit CI | Follow-up report commit `c145e1643eec069d9b5715f9e2bdce5b95c7b572` passed GitHub Actions [run 53040631768](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53040631768) on that exact SHA. |
| Latest report result | Follow-up report commit `59045be89be03a85dd9c635600532853677c0ca5` passed GitHub Actions [run 53040821513](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53040821513) on that exact SHA. |
| Latest report commit CI | Follow-up commit `a9e8bb39105068ecf99f17de57d57ae4f47c5957` passed GitHub Actions [run 53041157075](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53041157075) on that exact SHA. |
| Current report commit CI | Follow-up commit `aedec8e4785302a72ea8203a9996792001e6583a` passed GitHub Actions [run 53041345023](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53041345023) on that exact SHA. |
| Latest report CI | Follow-up commit `06e6570a913293f94855714c9a435659ab8d861f` passed GitHub Actions [run 53040978530](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53040978530) on that exact SHA. |
| Limits | These source contracts do not verify live Auth or confirmation email behavior. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Recheck workout set race migration

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `7b30da3657b5e0a3816ec6e63977507fe0de9107`, matching `origin/main`. `.serena/` was not accessed. |
| Source review | Migration `20261230110000_protect_completed_workout_set_races.sql` locks the parent reached through the original set owner/exercise before checking active status, preserves cascade deletes, and rejects set-link changes. No source issue was reproduced. |
| Focused tests | `npm exec vitest -- run src/features/workouts/completed-set-race-migration-contract.test.ts` passed 4/4. |
| Runtime blocker | `supabase` and `psql` are unavailable; loopback port 54321 is closed. The migration and concurrent update/delete checks were not run. Apply/test only on an already available disposable local Supabase database with synthetic accounts. |
| Report commit CI | Report commit `433c502d9c13841a37f1685013de13ee91a83df8` passed GitHub Actions [run 53039523428](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53039523428) on that exact SHA. |
| Latest report commit CI | Follow-up report `30f6a5cbf4631111be2d4398d202658b3c9c8bb7` passed GitHub Actions [run 53039744785](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53039744785) on that exact SHA. |
| Limits | Source tests do not prove transaction/concurrency behavior. No tool installation, hosted service, production data, account, secret, or provider access occurred. |

## 2026-12-31 Recheck account export boundaries

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `f371159c67ea661f25babc89d257c568c3616a09`, matching `origin/main`. `.serena/` was not accessed. |
| Source review | Export kinds are allowlisted; reads are owner-filtered; date/timezone boundaries and pagination are validated; rows/bytes are bounded; abort signals propagate; and spreadsheet formula-like values are escaped. No source defect was reproduced. |
| Focused tests | `npm exec vitest -- run src/features/account/data-export.test.ts src/features/account/downloads.test.ts src/app/api/account/export/route.test.ts` passed 23/23 across 3 files. |
| CI | GitHub Actions [run 53038772977](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53038772977) passed `npm run verify:release` on exact SHA `f371159c67ea661f25babc89d257c568c3616a09`. |
| Report commit CI | Report commit `64fd186a75b640bfa1a432428ebcc49caca0750f` passed GitHub Actions [run 53039029287](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53039029287) on that exact SHA. |
| Latest report commit CI | Follow-up report `e1adf28fcad01ec8c4d3d786c1bfedc06a1bb5ee` passed GitHub Actions [run 53039198452](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53039198452) on that exact SHA. |
| Limits | Mocks do not establish effective RLS or actual browser download behavior. No account was accessed or export data generated. No hosted service, production data, secret, or provider was accessed. |

## 2026-12-31 Review calendar and dashboard query indexes

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `90c450fefbe21d80d3ea4d4b385ad1b3e6937e7b`, matching `origin/main`. `.serena/` was not accessed. |
| Source review | Calendar/dashboard filters align with source indexes for food-log dates, completed workouts, schedule dates, meal-plan dates, daily-target effective dates, and measurement dates/types. No missing source index was reproduced. |
| Focused tests | `npm exec vitest -- run src/features/calendar/calendar-window.test.ts src/features/calendar/calendar-page-feedback.test.ts src/features/workouts/schedule-migration-contract.test.ts src/features/workouts/schedule-data.test.ts src/features/nutrition/meal-plan-table-migration-contract.test.ts src/features/profile/profile-data-migration-contract.test.ts src/features/workouts/data.test.ts` passed 26/26 across 7 files. |
| CI | GitHub Actions [run 53038330631](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53038330631) passed `npm run verify:release` on exact SHA `90c450fefbe21d80d3ea4d4b385ad1b3e6937e7b`. |
| Report commit CI | Report commit `55fe358c1db6ad6e5847ecfdafc61d395a3783aa` passed GitHub Actions [run 53038591197](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53038591197) on that exact SHA. |
| Limits | Source review does not establish representative query plans or authenticated behavior. The local Supabase CLI/disposable database remains unavailable. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Verify rest timer storage fallback

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `32e1f9afb2125be0a1a0c48ba3e609aa31908459`, matching `origin/main`. `.serena/` was not accessed. |
| Coverage addition | Added a synthetic test with throwing `sessionStorage` methods; the in-memory fallback starts and finishes a timer and ignores duplicate completion. No application source defect was reproduced. |
| Focused tests | `npm exec vitest -- run src/features/workouts/rest-timer-store.test.ts src/domain/workouts/rest-timer.test.ts src/features/workouts/workout-action-safety.test.ts src/features/workouts/components/training-layout.test.ts` passed 26/26 across 4 files. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 702 tests across 142 files, production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase and authenticated browser/external-provider checks were skipped. |
| Commit and CI | Committed and safely pushed as `20ae9561ad2acccad1ac2b37272ceb2430c60f4f`; GitHub Actions [run 53038093749](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53038093749) passed on that exact SHA. |
| Limits | This is mocked storage behavior, not platform browser/background suspension verification. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Protect password recovery contracts

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `aa71921c51697c0c55cf5cd40a310916b0982e5f`, matching `origin/main`. `.serena/` was not accessed. |
| Coverage addition | Added source-contract tests for forgot-password retry feedback reset, reset callback target, enumeration-safe confirmation, Auth error feedback, and password update before redirect. No application source defect was reproduced. |
| Focused tests | `npm exec vitest -- run src/features/auth/components/password-recovery-contract.test.ts src/features/auth/components/auth-contrast.test.ts src/features/auth/components/login-form.test.ts src/app/auth/callback/route.test.ts src/features/auth/schemas.test.ts` passed 17/17 across 5 files. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 701 tests across 142 files, production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase and authenticated browser/external-provider checks were skipped. |
| Commit and CI | Committed and safely pushed as `6494b77ce65622f2f6ba237e02d8ad32ac13e82d`; GitHub Actions [run 53037321012](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53037321012) passed on that exact SHA. |
| Report commit CI | Report update commit `3c246a2a9c2161b9378986fe20b6459db75172dc` passed GitHub Actions [run 53037504272](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53037504272) on that exact SHA. |
| Latest report commit CI | Follow-up report commit `32e1f9a` passed GitHub Actions [run 53037510743](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53037510743) on exact SHA `32e1f9a`. |
| Limits | These contracts do not verify real Supabase email, recovery-token, session, or password-update behavior. Auth runtime remains gated on an already available disposable local Supabase/Auth environment with synthetic accounts. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Stabilize latest workout selection

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `3e5eb8fadfed5758c941704191f8ebaabb60e556`, matching `origin/main`. `.serena/` was not accessed. |
| Finding and change | The dashboard's latest completed-workout query ordered only by completion timestamp; equal timestamps had no deterministic tie-breaker. Added descending workout ID ordering, matching the stable history ordering, and asserted both keys. |
| Focused tests | `npm exec vitest -- run src/features/workouts/data.test.ts src/features/workouts/components/workout-dashboard-summary.test.ts src/features/workouts/components/training-layout.test.ts src/domain/workouts/date-range.test.ts` passed 22/22 across 4 files. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 699 tests across 141 files, production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase and authenticated browser/external-provider checks were skipped. |
| Limits | This verifies source query ordering with mocks, not authenticated database behavior. The local Supabase CLI/disposable database remains unavailable. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Assert profile wizard owner filters

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `876076603dd05912f2f6b0c08a8c395135818fab`, matching `origin/main`. `.serena/` was not accessed. |
| Coverage addition | Added a synthetic regression asserting the profile wizard scopes profile, goal, active-target, and latest-weight reads to the supplied user, and maps the latest weight. No application source defect was reproduced. |
| Focused tests | `npm exec vitest -- run src/features/profile/data.test.ts src/features/profile/profile-data-migration-contract.test.ts src/features/profile/defaults.test.ts src/features/profile/components/profile-wizard.test.ts` passed 22/22 across 4 files. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 699 tests across 141 files, production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase and authenticated browser/external-provider checks were skipped. |
| Limits | Synthetic owner predicates do not establish effective RLS or authenticated behavior. The local Supabase CLI/disposable database remains unavailable. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Cover meal-plan read paths

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `d17f737f4f0eefc9f1da3cac734f21c68c1d1e59`, matching `origin/main`. `.serena/` was not accessed. |
| Coverage addition | Added direct synthetic `loadMealPlans` and `loadMealPlanWeek` tests for owner/date bounds, scaled nutrition snapshots, malformed snapshot exclusion, local week counts, and failed/over-limit reads. Preserved the existing portion scaling and conversion migration contract tests. No application source defect was reproduced. |
| Focused tests | `npm exec vitest -- run src/features/nutrition/meal-plans-data.test.ts src/features/nutrition/meal-plan-actions.test.ts src/features/nutrition/meal-plan-copy.test.ts src/features/nutrition/components/data-availability.test.ts src/features/nutrition/components/nutrition-layout.test.ts` passed 50/50 across 5 files. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 698 tests across 141 files, production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase and authenticated browser/external-provider checks were skipped. |
| Commit and CI | Committed and safely pushed as `e7d428a0ff3758782c5cf37ec21809c1d1441cb3`; GitHub Actions [run 53035686494](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53035686494) passed on that exact SHA. |
| Limits | Mocks do not prove effective RLS or authenticated reads. The local Supabase CLI/disposable database remains unavailable. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Recheck service-worker privacy boundary

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `7e02af2671c8519561d66f7e39f3db3c6102c0d0`, matching `origin/main`. `.serena/` was not accessed. |
| Source review | The worker precaches only `/offline.html`, handles failed GET navigations without storing successful responses, bypasses `/api`, API subpaths, and the manifest, and does not intercept writes. No authenticated page/user response is added to the service-worker cache. No source defect was reproduced. |
| Focused tests | `npm exec vitest -- run src/components/layout/service-worker.test.ts src/app/root-layout.test.ts src/lib/auth/route-policy.test.ts` passed 21/21 across 3 files. |
| Limits | This was source/mocked review; the previously recorded local Chromium PWA check was not repeated. HTTPS installation, platform-specific behavior, and CDN behavior remain unverified. Because no application code changed, the full release gate was not rerun. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Review adaptive goal evidence gates

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `06a844b8d9501171bdcc2ac4e0b7f956e3ee4f54`, matching `origin/main`. `.serena/` was not accessed. |
| Source review | Goal trends align to 28 completed local dates, require four weekly weight averages with at least three observations each, and gate target review on stable targets plus comparable intake. Recorded maintenance requires complete non-estimated seven-day weeks, stable weight, and intake variance/outlier checks. No deterministic source discrepancy was reproduced; no application code changed. |
| Focused tests | `npm exec vitest -- run src/domain/progress/adaptive-goals.test.ts src/domain/progress/maintenance.test.ts src/features/progress/data.test.ts src/features/progress/components/progress-dashboard.test.ts` passed 19/19 across 4 files. |
| Limits | These tests do not constitute clinical validation, authenticated database proof, or live profile-data verification. Because no application code changed, the full release gate was not rerun. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Cover saved food favorite reads

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `5bcef56110e44bc3292a08e67b54a22fb9f188d2`, matching `origin/main`. `.serena/` was not accessed. |
| Coverage addition | Added direct `loadFavoriteFoods` tests for owner filtering, stable newest/provider/id ordering, default/explicit limits, provider ID/unit mapping, and error handling. No application source defect was reproduced. |
| Focused tests | `npm exec vitest -- run src/features/nutrition/favorite-foods-data.test.ts src/features/nutrition/favorite-food-actions.test.ts src/features/nutrition/food-discovery.test.ts src/features/nutrition/components/nutrition-layout.test.ts` passed 34/34 across 4 files. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 695 tests across 141 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Commit and CI | Committed and safely pushed as `27bf3d7d58aa477d7b7fae2fd0ceefbcb4f4ded2`; GitHub Actions [run 53033856973](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53033856973) passed `npm run verify:release` on that exact SHA. |
| Limits | Mocked reads do not establish effective RLS or authenticated behavior. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Cover saved meal reads

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `784cdddc709c2a11eaf35f135ed81a357deae15d`, matching `origin/main`. `.serena/` was not accessed. |
| Coverage addition | Added direct `loadSavedMeals` tests for owner scoping, descending creation order and limit, valid snapshot preservation, malformed ingredient snapshot exclusion, and query-error propagation with an empty failed-read result. The Nutrition page receives the availability state separately. No app source defect was reproduced. |
| Focused tests | `npm exec vitest -- run src/features/nutrition/saved-meals-data.test.ts src/domain/nutrition/saved-meal.test.ts src/features/nutrition/saved-meal-actions.test.ts src/features/nutrition/components/nutrition-layout.test.ts` passed 32/32 across 4 files. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 693 tests across 140 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Commit and CI | Committed and safely pushed as `0981a40eadd9f9b06bed55cc202d2f6e0dc4b754`; GitHub Actions [run 53033146810](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53033146810) passed `npm run verify:release` on that exact SHA. |
| Limits | Synthetic tests do not prove effective RLS or authenticated reads. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Cover saved routine reads

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `90e076768082313335b43e796d30fc6e1f4970cd`, matching `origin/main`. `.serena/` was not accessed. |
| Coverage addition | Added direct `loadWorkoutRoutines` tests for owner-scoped routine/exercise reads, the 50-row bound, exercise association, empty-state query avoidance, and both errors failing closed without partial routines. No application source defect was reproduced. |
| Focused tests | `npm exec vitest -- run src/features/workouts/routine-data.test.ts src/features/workouts/routine-actions.test.ts src/features/workouts/routine-form.test.ts src/features/workouts/components/training-layout.test.ts` passed 28/28 across 4 files. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 691 tests across 139 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Commit and CI | Committed and safely pushed as `d562c398ab148eebc4bcda010c83b02c4a1d4614`; GitHub Actions [run 53032336794](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53032336794) passed `npm run verify:release` on that exact SHA. |
| Limits | Mocked tests do not prove effective RLS or authenticated routine behavior. `supabase`, `psql`, and local database ports are unavailable. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Cover workout schedule reads

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `30d9cc6c002db2c89b37451cd16d7db62dd01e1f`, matching `origin/main`. `.serena/` was not accessed. |
| Coverage addition | Added direct tests for `loadWorkoutSchedule` owner/date scoping, owner-scoped linked workout reads, planned/started/completed/rest mapping, no-linked-workout behavior, and schedule/workout query failures returning unavailable without exposing partial rows. No app source defect was reproduced. |
| Focused tests | `npm exec vitest -- run src/domain/workouts/schedule.test.ts src/features/workouts/schedule-actions.test.ts src/features/workouts/schedule-data.test.ts src/features/workouts/schedule-migration-contract.test.ts` passed 17/17 across 4 files. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 688 tests across 138 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Commit and CI | Committed and safely pushed as `e31e4e025be4b4796f5502477f4abf8b0de05854`; GitHub Actions [run 53031451778](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53031451778) passed `npm run verify:release` on that exact SHA. |
| Limits | Synthetic mocks do not prove authenticated database isolation or transaction concurrency. `supabase`, `psql`, and loopback ports 54321–54324 are unavailable. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Review workout progression evidence

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `9abcbbda366049e60a984301265da9f7d23f22fe`, matching `origin/main`. `.serena/` was not accessed. |
| Source review | Progression groups by catalog/custom identity, deduplicates workout IDs, excludes unfinished and warm-up sets, and requires three comparable sessions. Pain uncertainty suppresses advice; changed set count/load or invalid reps produce insufficient evidence. Performance ignores invalid reps and missing/nonfinite loads and only marks heavier or equal-load/higher-rep improvement. No deterministic issue was reproduced; no application code changed. |
| Focused tests | `npm exec vitest -- run src/domain/workouts/progression.test.ts src/domain/workouts/working-performance.test.ts src/features/workouts/components/progression-advice.test.ts` passed 16/16 across 3 files. |
| Limits | These are source and synthetic tests, not authenticated workout or database concurrency proof. The disposable local Supabase/Auth runtime remains unavailable. No hosted service, account, production data, secret, or provider was accessed. |

## 2026-12-31 Review completed-period Progress reporting

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `64b7fb5e5307f44edfb7b040ea6a32a008e623e9`, matching `origin/main`. `.serena/` was not accessed. |
| Source review | Completed week/month bounds use calendar arithmetic and exclude the current period. Owner-scoped Progress queries extend to the earliest current/comparison/report date and derive UTC bounds from the profile timezone. Summaries keep recorded zero separate from missing data, deduplicate weights by local date, and count days from daily workout counts. No deterministic discrepancy was reproduced; no application code changed. |
| Focused tests | `npm exec vitest -- run src/domain/progress/period-report.test.ts src/features/progress/data.test.ts src/features/progress/components/progress-dashboard.test.ts` passed 10/10 across 3 files. |
| Limits | These are source and mocked data tests, not authenticated owner isolation or live aggregation. `supabase` and `psql` remain unavailable and Docker has no running containers. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Verify Philippines food discovery and mocked search pacing

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `6812c8dd8db93ba108cb538638ded31713b1e007`. `.serena/` was not accessed. |
| Local food data and ranking | Confirmed sourced local cooked white rice and pork adobo recipe portions and nutrient values in `local-philippines.ts`. Added a ranking regression for both local foods above synthetic packaged matches. Existing tests verify local-first general search and explicit packaged Open Food Facts mode. No data defect was reproduced. |
| Mocked provider pacing | Added checks for 15 distinct outgoing query terms separated by at least 6,100 ms and successful recovery after an internal 60,000 ms cooldown following a mocked 429. Existing cache, normalized duplicate/in-flight reuse, cancellation, and 429 queue coverage passed. The 6.1-second interval is an internal minimum only; mocks cannot prove the provider's external per-IP threshold or guarantee. No live Open Food Facts or USDA requests were made. |
| Focused tests | `npm exec vitest -- run src/services/food-data/local-philippines.test.ts src/services/food-data/providers.test.ts src/features/nutrition/food-discovery.test.ts src/app/api/nutrition/search/route.test.ts src/features/nutrition/components/nutrition-layout.test.ts` passed 74/74 across 5 files. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 685 tests across 137 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Commit and CI | Committed and safely pushed as `cc3739a188a21f2d3c7a4804ccfe8906c7771d63`; GitHub Actions [run 53029673080](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53029673080) passed `npm run verify:release` on that exact SHA. |
| Limits | `supabase` and `psql` are unavailable and Docker has no running containers. The workout set race migration was not applied or runtime-tested. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Refresh dependency security baseline

| Check | Result |
| --- | --- |
| Starting checkout and CI | Clean `main` at `06d31c1213c0729f2a299bfa3fe43d812d34df83`, matching `origin/main`; GitHub Actions [run 53028271064](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53028271064) passed for the exact SHA. `.serena/` was not accessed. |
| Dependency audits | `npm audit` and `npm audit --omit=dev` each reported 0 vulnerabilities. |
| Installed tree | `npm ls --depth=0` completed successfully with all listed direct packages present. No manifest or lockfile changes were needed. |
| Limits | This is an advisory database and installed dependency snapshot, not a hosted runtime or code-specific security review. No secrets or hosted service were accessed. |

## 2026-12-31 Recheck Progress check-in write recovery

| Check | Result |
| --- | --- |
| Starting checkout and CI | Clean `main` at `a1322fb6160d0ea3444eea4cca9493ffca0a9d3d`, matching `origin/main`; GitHub Actions [run 53027913037](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53027913037) passed on the exact SHA. `.serena/` was not accessed. |
| Source review | Save/delete use authenticated server-owned RPCs and generic errors. Rejected actions become retry feedback. Failed save retains the dialog values without refreshing; failed delete leaves the record displayed without refreshing. No distinct defect reproduced. |
| Focused tests | `npm exec vitest -- run src/features/progress/checkin-actions.test.ts src/features/progress/checkin-action-safety.test.ts src/features/progress/checkin-schemas.test.ts src/features/progress/components/progress-dashboard.test.ts` passed 19/19 across 4 files. |
| Limits | This is source/mocked evidence, not live RPC rejection, owner isolation, or signed-in browser proof. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Recheck account-deletion recovery controls

| Check | Result |
| --- | --- |
| Starting checkout and CI | Clean `main` at `cd9fd7108d7c815fae33777a4f9f6486f0100568`, matching `origin/main`; GitHub Actions [run 53027560309](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53027560309) passed for that exact SHA. `.serena/` was not accessed. |
| Source review | Panel cancellation is hidden after the recovery window, load/configuration errors are announced, and backup retention is disclosed. Server actions require exact confirmation, fail closed without purge configuration, and route overdue requests outside recovery. No distinct defect reproduced. |
| Focused tests | `npm exec vitest -- run src/features/account-deletion/panel.test.ts src/features/account-deletion/actions.test.ts src/features/account-deletion/availability.test.ts src/features/account/account-deletion-migration-contract.test.ts` passed 16/16 across 4 files. |
| Limits | These are source and mocked tests, not live Auth, database timing/isolation, or provider backup expiry. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Review calendar local-date boundaries

| Check | Result |
| --- | --- |
| Starting checkout and CI | Clean `main` at `e119c228a089dcffb605f75de2ec3fd301bba273`, matching `origin/main`; GitHub Actions [run 53027136478](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53027136478) passed on the exact SHA. `.serena/` was not accessed. |
| Source review | Calendar ranges use validated local-date values and profile timezone start boundaries. Date-only activity retains its local date; completed workouts and measurements are converted to the profile timezone before grouping. No distinct defect was reproduced. |
| Focused tests | `npm exec vitest -- run src/features/calendar/calendar-window.test.ts src/features/calendar/calendar-page-feedback.test.ts` passed 5/5 across 2 files. |
| Limits | This does not verify authenticated calendar reads or query plans at representative account scale. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Guard training schedule states

| Check | Result |
| --- | --- |
| Starting checkout and CI | Clean `main` at `c1bd491d67d672be9ecda71ba2c2f596e8adbc26`, matching `origin/main`; GitHub Actions [run 53026218010](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53026218010) passed for the exact SHA. `.serena/` was not accessed. |
| Journey states | Synthetic component renders cover a started schedule entry linking to the active-workout heading, a planned start disabled while a workout is active, and the unavailable schedule alert. |
| Focused test | `npm exec vitest -- run src/features/workouts/components/training-schedule.test.ts` passed 3/3. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 682 tests across 137 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Post-push CI | GitHub Actions [run 53026901138](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53026901138) passed `npm run verify:release` for exact SHA `05329bade500637135a8b12d551e63626978c253`. |
| Limits | Render tests do not prove authenticated schedule reads or database start transactions. The local disposable Supabase database is unavailable; no hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Guard workout dashboard CTA destinations

| Check | Result |
| --- | --- |
| Starting checkout and CI | Clean `main` at `62af54b8fdb537bb7f0b372e2748c1e5c4ccd147`, matching `origin/main`; GitHub Actions [run 53025406553](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53025406553) passed for the exact SHA. `.serena/` was not accessed. |
| Journey contract | The summary component’s active/idle CTA destinations match `WorkoutTracker`’s `active-workout-heading` and `start-workout-name` IDs. Added component tests for both states and the error fallback link. |
| Focused test | `npm exec vitest -- run src/features/workouts/components/workout-dashboard-summary.test.ts` passed 2/2. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 679 tests across 136 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Post-push CI | GitHub Actions [run 53025974417](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53025974417) passed `npm run verify:release` for exact SHA `662fcc29bab81c95e29e55c690318fd390914ab8`. |
| Limits | This verifies rendered link destinations, not authenticated live navigation. The migration race runtime gate remains blocked by the unavailable disposable local database; no hosted service, account, production data, secret, or provider was accessed. |

## 2026-12-31 Strengthen workout set race migration contract

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `a2b905227007a6b0ad56d113d5c52cf1db0a6f39`, matching `origin/main`; `.serena/` was not accessed. |
| Contract gap and change | The contract did not bind the workout lock to the set’s original exercise and owner, and did not assert the cascade fast path precedes locking (needed because the cascading delete may already remove the exercise row). Added source assertions for the workout/exercise/owner predicates and cascade-branch ordering. No migration SQL changed. |
| Focused test | `npm exec vitest -- run src/features/workouts/completed-set-race-migration-contract.test.ts` passed 4/4 after both assertions. |
| Release gate | After both assertions, loopback-only placeholders allowed `npm run verify:release` to pass lint, typecheck, 678 tests across 136 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Post-push CI | GitHub Actions [run 53025170148](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53025170148) passed `npm run verify:release` for exact SHA `2c9613ba59609972a625db2d1c5c2a1b2c5895b4`, including the cascade-order assertion. Earlier lock-scope SHA `2cffa3462028c37e9b0eedbeb94ae1f6dbc430a6` passed run [53024228725](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53024228725). |
| Runtime limit | `supabase` and `psql` are unavailable. Docker is installed, but `docker ps` returned no running containers. The migration was not applied or tested against a database. No hosted service, production data, account, secret, or provider was accessed. |

## 2026-12-31 Measure dashboard nutrition macro layout

| Check | Result |
| --- | --- |
| Starting checkout and CI | Clean `main` at `63a36f5742ff25ac187da05d3ffb7476bc7b70e5`, matching `origin/main`. GitHub Actions [run 53022819014](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53022819014) passed on that exact SHA. `.serena/` was not accessed. |
| Visual harness | Rendered the actual `TodayNutritionSummary` with synthetic props in a temporary local Next route, using existing Chromium and Playwright. Matched the dashboard’s outer width/padding. Removed the route after capture; no real account or data was used. |
| Viewports and themes | Tested 320, 375, 430, 768, and 800 CSS pixels in blue, dark, and wellness themes (15 layouts, 45 macro label/value pairs). `documentElement.scrollWidth` matched viewport width in all 15. The macro layout stacked at 320px; at 768px each of three columns measured 210px and at 800px 220.7px. Every label box ended before its value box began, and screenshots showed readable content. No overlap reproduced; no source change was needed. The prior screenshot may predate current layout, but its source revision is unknown. |
| Limits | Synthetic component rendering does not prove signed-in dashboard behavior, live data, authenticated shell layout, or pixel match with the earlier screenshot. No hosted service, production data, secret, or provider was accessed. |

## 2026-12-31 Recheck auth proxy and redirect boundaries

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `0ae626182e91bd0aa501f166883b98d6a3563258`, matching `origin/main`; `.serena/` was not accessed. |
| Source review | The Next.js proxy refreshes Supabase claims and redirects anonymous visitors from app pages; API handlers enforce their own auth. The authenticated app layout independently checks `getAuthenticatedUser()` before rendering `AppShell`, and missing public Supabase config renders a setup state. Shared `getSafeNextPath` rejects external, protocol-relative, backslash, and control-character targets. The callback bounds code length, exchanges server-side, and returns same-origin relative redirects with `private, no-store`. `/reset-password` is under the authenticated app layout. |
| Focused tests | `npm exec vitest -- run src/lib/auth/route-policy.test.ts src/app/auth/callback/route.test.ts src/features/auth/components/login-form.test.ts src/features/auth/components/register-form.test.ts src/components/layout/authenticated-page-boundary.test.ts` passed 23/23 across 5 files. No defect was reproduced; no application code changed. |
| Limits | These are source and mocked tests, not live Auth, session-cookie tampering, hosted callback/SMTP, or two-user RLS verification. The disposable local Supabase/Auth stack remains unavailable. No hosted service, production data, or secret was accessed. |

## 2026-12-31 Smoke-test public and unauthenticated browser routes

| Check | Result |
| --- | --- |
| Starting checkout and tools | Clean `main` at `e6765dcfc5d092376567e856993e197cb54820d2`, matching `origin/main`. Existing `/usr/bin/chromium` and Cloud Python Playwright 1.62.0 were used; no dependency was installed. `.serena/` was not accessed. |
| Local setup | Existing production build served at `http://127.0.0.1:3528` with `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` and a synthetic publishable-key placeholder. No local Auth/database stack was running or contacted. Server stopped after checks. |
| Public routes | `/login`, `/register`, and `/forgot-password` each rendered at 320, 390, 768, 1280, and 1440 CSS pixels. Each response was 200, retained the expected path, had exactly one visible `main` landmark, allowed keyboard Tab to reach an interactive control, had no horizontal overflow, and showed no Next.js/error overlay. |
| Unauthenticated redirects | `/`, `/reset-password`, `/nutrition`, `/workouts`, `/progress`, `/calendar`, and `/settings/profile?section=targets` redirected to `/login` at representative mobile and desktop widths (320, 390, 1280 for root/reset; 390, 1280 for protected app routes). Every requested path/query was preserved in `next`, and every login page rendered without overflow. |
| Runtime observations | Across all runs there were no browser console errors, uncaught page errors, or failed network requests. 31 browser checks passed. The first run’s only failure was a too-strict smoke assertion that omitted the settings query from expected `next`; the corrected assertion and complete rerun passed. |
| Post-push CI | GitHub Actions [run 53021420294](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53021420294) passed the release job for exact commit `7bcdc87a758d9140287de171087c748020d9e82e`. |
| Limits | No account was created, no credentials were used, and no authenticated page or data write was tested. This confirms responsive DOM smoke behavior only; it is not a screenshot/pixel suite or proof of authenticated mobile behavior. No hosted service, database, live provider, production data, or secret was accessed. |

## 2026-12-31 Audit API route boundaries

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `d6374ff8ce6c91fd1b012cbbb94d3c877ea0f350`, matching `origin/main`; `.serena/` was not accessed. |
| Source review | Reviewed the account export, account deletion cron, Intelligence, nutrition barcode, nutrition food detail, nutrition interpretation, and nutrition search route implementations. Private routes authenticate before private data/provider actions, and service/data scopes use the authenticated identity or server-held cron credentials. AI request bodies are byte-bounded and schema-validated; responses use generic/sanitized failures. The cron route checks explicit scheduler/configuration state and a timing-safe bearer before constructing its service-role client. |
| Data boundary contracts | Food logs and custom foods have RLS policies keyed to `auth.uid()`. The AI quota function obtains `auth.uid()` inside a SECURITY DEFINER function, revokes execution from `PUBLIC`/`anon`, and grants it to `authenticated`; the public wrapper is security invoker. Intelligence context reads are filtered by the authenticated server-provided `userId`, with no caller-supplied ID accepted by the request schema. This is source evidence only. |
| Focused tests | All seven API route suites passed: 52/52 tests. Account export pagination/serialization passed 12/12, including spreadsheet formula-prefix and CSV quoting cases. Coverage includes unauthenticated short-circuiting, owner-ID derivation/export spoofing, private cache headers, bounded input, AI config/quota ordering, provider validation/failures, and cron missing-credential/configuration/error handling. No source defect was reproduced and no application code changed in this audit. |
| Related source contracts | Food-log RLS, AI quota grants, account-deletion migration, public-table RLS inventory, and profile/check-in RPC source contracts passed 13/13 across 5 files. These checks do not verify deployed effective grants or two-user isolation. |
| Post-push CI | GitHub Actions [run 53019916197](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53019916197) passed `npm run verify:release` for exact commit `f33f55aae7f4ae911fa11225abdd55921a3c3223`. |
| Limits and next gate | Hosted effective grants, two-user Auth/RLS behavior, provider operation, and cron execution were not tested. A disposable local Supabase stack is still unavailable (`supabase` and `psql` absent; no running Docker containers). Hosted Auth/SMTP/callbacks, provider/AI configuration, authenticated visual journeys, scheduler, and owner license/support/privacy decisions remain open. No hosted service, production data, live provider, or secret was accessed. |

## 2026-12-31 Preserve historical meal dates across timezone offsets

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `c0eeebcfdc02254023810aeecdcd1695b98254c5`, matching `origin/main`; `.serena/` was not accessed. |
| Cross-audit | Reviewed auth/onboarding, Philippine food search and repeated requests, meal log/edit/delete and displayed totals, AI configuration/failure handling, workout creation/set completion and Progress aggregation, account-deletion UI, and mobile source/markup. No other reproducible defect was identified in these source/test paths. This did not prove live Auth/RLS, database concurrency, or pixel layout. |
| Finding and fix | Historical standard, saved, and estimated meals used the selected local day’s UTC start plus 12 hours. In UTC+14 this instant belongs to the next local date, causing a valid past-day meal to be rejected. Added `getMiddleOfLocalDateUtc`, based on actual local-day boundaries, and changed all three historical meal paths to use it. |
| Focused tests | `npm exec vitest -- run src/lib/dates/local-date.test.ts src/features/nutrition/actions.test.ts src/features/nutrition/estimated-actions.test.ts src/features/nutrition/saved-meal-actions.test.ts` passed 29/29 across four files. Tests cover UTC+14, a 23-hour DST date, and a skipped calendar date. |
| Release gate | Initial run without public Supabase variables stopped during build with `SupabaseConfigurationError`; no live integration was attempted. With loopback-only placeholder URL/key values, `npm run verify:release` passed lint, typecheck, 677 tests across 136 files, production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Post-push CI | GitHub Actions [run 53019012201](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53019012201) passed `npm run verify:release` for exact commit `1140d989d81018e8bf3f583134de9d99f2caf04c`. |
| Limits and next gate | `supabase` and `psql` are unavailable and Docker has no running containers, so migration `20261230110000_protect_completed_workout_set_races.sql` and database-backed account-deletion boundaries were not rehearsed. Auth/RLS isolation, authenticated pixel-level mobile behavior, hosted AI/provider config, scheduler, and license/support/privacy decisions remain open. No hosted service, production data, provider, or secret was accessed. |

## 2026-12-31 Guard CI workflow permission boundaries

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `ceda47de3658813872bafa27957c439cd810db6d`, matching `origin/main`; GitHub Actions run `53016160588` passed. `.serena/` was not accessed. |
| Workflow source contract | Added checks for `pull_request`, `main` push, and manual triggers; `npm run verify:release`; read-only `contents: read`; `persist-credentials: false`; absence of GitHub secret references; and loopback-only public Supabase placeholders. The workflow test passed 3/3. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 676 tests across 136 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Limits | This protects repository workflow source from accidental permission/configuration changes; it does not verify hosted GitHub policy or runtime boundaries beyond the passing CI run. No hosted Supabase, production data, provider, or secret was accessed. |

## 2026-12-31 Guard account deletion deadline eligibility contract

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `ff4c47645a735da43e5ac8931e1d2e4e31986021`, matching `origin/main`; `.serena/` was not accessed. |
| Contract gap | The migration test already checked cancellation’s strict `delete_after > clock_timestamp()` predicate, but did not assert the purge function’s inclusive due predicate. Added an assertion scoped to `purge_due_account_deletions` for `delete_after <= clock_timestamp()`. Together the source checks preserve complementary eligibility at exact equality. |
| Focused test | `npm run test -- src/features/account/account-deletion-migration-contract.test.ts` passed 3/3. This verifies migration source only; it is not an exact-deadline database runtime test. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 673 tests across 135 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Limits | CLI/database gates remain open: exact equality/DST, owner isolation, duplicate workers, and transaction failures need an already available disposable local Supabase database with synthetic accounts. No hosted service or production data was accessed. |

## 2026-12-31 Avoid spending AI quota when Intelligence is unconfigured

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `fd52191917ad09e4c8acc46bf2b468e1de1a9628`, matching `origin/main`; `.serena/` was not accessed. |
| Finding and fix | `/api/intelligence` previously initialized the database client and consumed per-user AI quota before `requestOpenAiStructured` reported a missing server key. The route now returns its existing safe 503 configuration message before either operation. No key value was read or printed. |
| Focused test | `npm run test -- src/app/api/intelligence/route.test.ts` passed 8/8. The new mocked case stubs the environment as unconfigured and asserts a 503 with no database client, quota, or AI-service call. Existing provider cases explicitly stub a synthetic configured key. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 673 tests across 135 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Limits | The test proves request ordering with mocks only; deployed configuration and live provider behavior remain unverified. No hosted service, production data, or secret was accessed. |

## 2026-12-31 Bound structured AI completion output

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `21b9a3fe0e1301d64a6b7d8de1b169db9d8c5d62`, matching `origin/main`; `.serena/` was not accessed. |
| Finding and fix | The shared server-side structured OpenAI client did not set a completion-token ceiling. It now sends `max_completion_tokens: 4096` for structured requests. The cap applies to existing structured AI modes and bounds provider-generated output; no live request was made. |
| Focused test | `npm run test -- src/services/ai/openai.test.ts` passed 4/4. Its mocked fetch assertion verifies the configured model, server-only authorization header, and 4,096-token request cap. |
| Release gate | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 672 tests across 135 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Limits | The mocked test does not establish acceptance by the deployed OpenAI model or the usability of live structured responses at this ceiling. No hosted service, production data, or secret was accessed. |

## 2026-12-31 Refresh dependency security baseline

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `657c6d557f60c84c6bdbfc7b25e8212bca0f9660`, matching `origin/main`; `.serena/` was not accessed. |
| Advisories | `npm audit --json` and `npm audit --omit=dev --json` both exited successfully and reported zero vulnerabilities at info, low, moderate, high, and critical severities. npm reported 696 dependency entries (60 production, 588 development, and 117 optional; categories overlap). |
| Installed tree and lockfile | `npm ls --depth=0` succeeded. `package.json` and lockfile root name/version matched; direct dependency and devDependency declarations matched. No dependency update was warranted. |
| License metadata | `package.json` has no `license` field, and Git tracks no `LICENSE` or `COPYING` file. Selecting an open-source license remains an owner decision. |
| Scope | This was a dependency/metadata audit only; no application code, database, account, provider, or secret was changed or accessed. |

## 2026-12-31 Guard workout set completion race migration source contract

| Check | Result |
| --- | --- |
| Checkout and database boundary | Started from clean `main` at `379eecb526b1a9ed7eebac38bd7f10e2aeb2da48`, matching `origin/main`; `.serena/` was not accessed. Supabase CLI and `psql` were unavailable, Docker had no running containers, and `127.0.0.1:54321` was closed. The migration was not applied; no hosted database, production data, or secrets were accessed. |
| Source contract | Added focused assertions for the existing trigger attachment, parent-workout `FOR UPDATE` before the active-state check, cascade-delete handling, and immutable set owner/exercise links. `npm run test -- src/features/workouts/completed-set-race-migration-contract.test.ts` passed 3/3. Existing concurrent update/delete integration checks remain unrun because the disposable database is unavailable. |
| Responsive summary review | Source and component tests confirm the calorie and macro areas stack, long macro values use wrapping blocks, and the heading/action row can wrap. No source-level overlap defect was reproduced. No pixel-layout conclusion is claimed: the existing browser flow needs a synthetic onboarded account and writes meal data. |
| Release gate | Using loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 672 tests across 135 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |

## 2026-12-31 Disable legacy USDA detail calls in Philippines mode

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `1676ce0461acc179d3b551a6410ea18e4d7db9c7`, matching `origin/main`; `.serena/` was not accessed. |
| Finding and fix | Selecting a historical USDA favorite/recent item called the USDA detail adapter despite USDA search being disabled. The client now shows a Philippines-only message; the API rejects USDA detail providers; the service blocks valid legacy USDA IDs before fetch. Stored food-log snapshots stay available, while saved USDA favorites/discovery entries remain stored but cannot trigger USDA to load details. |
| Focused tests | `npm run test -- 'src/app/api/nutrition/foods/[provider]/[providerId]/route.test.ts' src/services/food-data/provider-detail-cancellation.test.ts src/services/food-data/provider-detail-id-validation.test.ts src/features/nutrition/components/nutrition-layout.test.ts src/services/food-data/providers.test.ts` passed 56/56 across five files. The mocks verify route/service/UI blocking and zero provider fetches for valid legacy IDs; malformed USDA IDs remain rejected. |
| Focused lint and patch | ESLint passed for the changed route, service, component, and tests. `git -c core.whitespace=cr-at-eol diff --check` passed. No USDA or other live provider was contacted. |
| Release gate and CI | With loopback-only public Supabase placeholders, `npm run verify:release` passed lint, typecheck, 669 tests across 134 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks. GitHub Actions [run 53011335680](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53011335680) passed for exact SHA `6ead7e104b5fddc6dc340de3df8744704d54b153`. Live Supabase, authenticated browser, and external-provider checks were skipped. |

## 2026-12-31 Keep nutrition search feedback tied to the current query

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `023edab260e12b57a19268d562f0d5754cd3e70e`, matching `origin/main`; `.serena/` was not accessed. |
| Reproduction and fix | A source-contract regression failed because changing the food query did not clear the previous no-results/error feedback. Added `setFeedback(null)` to the input change handler. Results, provider warnings, pending state, and request generation were already reset there. |
| Search routing and USDA | Search route accepts only `all` or `open_food_facts`; explicit service-level USDA search is rejected before fetch. `all` checks local Philippine food first and only falls through to Open Food Facts when no local match exists. Text search does not require or call USDA. Historical USDA-backed detail lookup is a separate route. |
| Open Food Facts behavior | Source review and mocks confirm normalized successful-result caching (five minutes, 64 entries), in-flight deduplication, a 6.1-second process-local request interval, an eight-second upstream timeout, and a 60-second cooldown after 429/503. Separate app instances do not share this process-local budget. |
| Focused tests | `npm run test -- src/app/api/nutrition/search/route.test.ts src/services/food-data/providers.test.ts src/services/food-data/local-philippines.test.ts src/features/nutrition/components/nutrition-layout.test.ts` passed 66/66 across four files. Added deterministic distinct-sequential-query, timed-out-search retry, and stale-feedback reset regressions; the suite also covers existing 429/cancellation paths. Stale-response UI coverage is a source-contract check, not an interactive browser race test. |
| Focused lint and patch | ESLint passed for `nutrition-tracker.tsx`, `nutrition-layout.test.ts`, and `providers.test.ts`. `git -c core.whitespace=cr-at-eol diff --check` passed on the final uncommitted diff. |
| Release gate and CI | First attempt without public Supabase variables stopped during build with `SupabaseConfigurationError`; no live integration ran. Rerun with the documented loopback-only public placeholders, `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release`, passed lint, typecheck, 667 tests across 134 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks. GitHub Actions [run 53009374486](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53009374486) completed successfully for exact SHA `687980134c154092ec048689f13ad5011c7a4c12`. Live Supabase, authenticated browser, and external provider checks were skipped. Latest user-supplied usage snapshot at 2026-12-31 17:27 UTC showed 3% five-hour usage, 37% weekly usage, and no reset credits. |

## 2026-12-31 Audit account deletion grace lifecycle

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `260f8bbaf884a4a7a9a15026662d61ea7d809e84`, matching `origin/main`. `.serena/` was not accessed. |
| Boundary and retry behavior | The request deadline is `now() + interval '7 days'`. Cancellation requires `delete_after > clock_timestamp()` and purge selects `delete_after <= clock_timestamp()`, so exact equality belongs to purge. A user ID primary key and `ON CONFLICT (user_id) DO NOTHING` preserve the original deadline on repeated requests. Settings uses the same strict `deadline > Date.now()` check before rendering cancellation. |
| Authorization and cleanup | Request/cancel RPCs require `auth.uid()` and are granted only to `authenticated`; RLS permits owner-only request reads. Settings is behind the authenticated app layout; account export requires an authenticated user. Purge requires `auth.role() = 'service_role'` and is granted only to service role; the cron route also checks a configured bearer secret before constructing its server-key client. Workout routine/exercise children are removed before Auth-user deletion; owner data otherwise cascades through `auth.users`. |
| Focused tests | Existing focused account-deletion tests passed 23/23 across five files. The synthetic integration fixture checks a 168-hour duration, anonymous request rejection, two-user isolation, and overdue purge, but not repeated active requests or exact equality at the deadline. No new tests were added. |
| Runtime blocker | The two-user fixture was not run here. `supabase`, `psql`, and `pg_isready` are unavailable; Docker has no running containers and ports 54321–54324 have no listeners. No database, hosted service, or production cleanup was invoked. |
| DST nuance and next check | PostgreSQL `timestamptz + interval '7 days'` can differ from 168 elapsed hours in a DST-observing session timezone. The repo does not set the DB session timezone, so current-runtime impact is unverified. On an already available disposable local stack, inspect `SHOW timezone`, test active request replay and exact-deadline cancellation/purge, and exercise a DST-spanning deadline in both UTC and a DST-observing session. If ATHLEAT guarantees 168 elapsed hours independent of DB timezone, add an additive migration using `interval '168 hours'` and verify it locally before commit. |
| Usage and release gate | Signed-in host usage snapshot at 2026-12-31 14:14 UTC: five-hour 10% remaining, weekly 65% remaining, no reset credits. This read-only audit made no source change; the long release gate was not rerun. |

## 2026-12-31 Improve auth contrast and focus

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `1d69f1ebae4b376788866d7cb889b1a568c12802`, matching `origin/main`. `.serena/` was not accessed. |
| Reproduced contrast gaps | Default auth electric blue `#268bff` on white measured 3.38:1 for normal text and white text on the submit button, below 4.5:1. Wellness input focus color `#6faf82` on white measured 2.58:1, below the 3:1 non-text indicator target. |
| Fix | Auth card text, validation, field focus, and button focus use high-contrast colors on the fixed white card. The mobile brand uses theme foreground/ring colors against the page background. Submit buttons use theme primary/primary-foreground colors and a primary hover color. The shared route/theme/viewport sweep was already recorded and was not repeated. |
| Focused tests | `npm run test -- src/features/auth/components/auth-contrast.test.ts src/features/auth/components/login-form.test.ts src/features/auth/components/register-form.test.ts` passed 5/5 across three files. The new regression parses current theme tokens and verifies auth text, button, hover, validation, and keyboard-focus contrast in blue, dark, and Wellness themes. |
| Release verification | With loopback-only placeholder Supabase public settings, `npm run verify:release` passed lint, typecheck, 664 tests across 134 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP smoke checks. |
| Limits | No database or real user was used. Live Supabase, authenticated browser, and external-provider checks were skipped. Runtime Auth/RLS remains gated on an already available disposable local Supabase/Auth stack with synthetic accounts. |

## 2026-12-31 Preserve workout loads across unit changes

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `2cc8ade9d2e0661dba3f1271aa37b9a0cbb62dfb`, matching `origin/main`. `.serena/` was not accessed. |
| Finding and fix | `workout_sets.load_lb` is canonical, but saved routine drafts used rounded display-unit values. Reopening `123.456 lb` in kg showed `55.999 kg`; a no-op save changed it to `123.457 lb`. The routine editor now keeps pounds in draft state, derives the controlled display value, and submits canonical pounds. It uses four decimal places for kg display and three for lb. |
| Focused tests | `npm run test -- src/features/workouts/routine-form.test.ts src/features/workouts/routine-actions.test.ts src/features/workouts/routine-migration-contract.test.ts src/features/workouts/components/training-layout.test.ts` passed 30/30 across four files. Tests cover the fractional round trip, RPC payload, unit-change draft wiring, and supported bounds. |
| Release verification | With loopback-only placeholder Supabase public settings, `npm run verify:release` passed lint, typecheck, 661 tests across 133 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP smoke checks. |
| Limits | No database or real user was used. Actual routine-save database effects remain unverified without an already available disposable local Supabase/Auth stack with synthetic accounts. Workout set completion/race migration and two-user Auth/RLS checks remain open. |

## 2026-12-31 Preserve canonical profile measurements across unit display changes

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `e8ebe23f057901d1303c9598f4d73c5b4f02cb29`, matching `origin/main`. `.serena/` was not accessed. |
| Metric default | `getEmptyProfileFormValues()` defaults new forms to metric. The original profile table migration and latest metric-default migration both specify `preferred_units = 'metric'`; a focused migration contract now checks these facts. |
| Reproduced canonical drift | Existing imperial hydration and unit-toggle conversion rounded height and weights to two decimals. Synthetic round trips reproduced `120.00 cm → 47.24 in → 119.99 cm`, `80.002 kg → 176.37 lb → 80.000 kg`, and `70.001 kg → 154.33 lb → 70.003 kg`. The profile RPC adds a body-measurement row and versions goal history when these canonical values differ. |
| Fix and regression evidence | A shared profile measurement formatter now preserves three decimal places for imperial inches and pounds; metric height/weight keep their canonical 2/3 decimal precision. Schema validation and output use the same canonical precision as persistence before checking bounds. Focused coverage round-trips all supported stored height steps (120.00–230.00 cm in 0.01 steps) and weight steps (30.000–350.000 kg in 0.001 steps) with zero failures. It also covers hydration → schema parse, the 120 cm lower boundary, and saved RPC values for height, current weight, target weight, and unit preference. Static migration assertions confirm history rows append only when those canonical values change. |
| Focused tests | `npm run test -- src/lib/units/conversions.test.ts src/features/profile/measurement-form.test.ts src/features/profile/defaults.test.ts src/features/profile/schemas.test.ts src/features/profile/actions.test.ts src/features/profile/components/profile-wizard.test.ts src/features/profile/profile-data-migration-contract.test.ts` passed 26/26 across seven files. |
| Release verification | With loopback-only placeholder Supabase public settings, `npm run verify:release` passed lint, typecheck, 651 tests across 132 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP smoke checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Limits | No database or real user was used. The mocked save test verifies canonical RPC arguments, and migration-source tests inspect the history guards; actual profile-save/history behavior still needs an already available disposable local Supabase/Auth stack with synthetic accounts. |

## 2026-12-31 Correct nutrition rounding and zero-target progress

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `332ad06518092473357c5aeaae4b70486cfd5489`, matching `origin/main`. `.serena/` was not accessed. |
| Calculation and date review | Food-log snapshots and quantities use three-decimal storage precision; fractional quantity scaling and aggregation matched that contract. Tracker/dashboard date selection uses the profile timezone and exact local date; the focused date suite passed coverage for timezone rollover and DST boundaries. No calculation or wrong-day defect was found in those paths. |
| Reproduced issues and fixes | `toFixed(1)` under-rounded stored `1.150 g` to `1.1 g`; display formatting now uses a tie-safe precision helper and renders `1.2 g`. `convertEstimateQuantity(0.072, "oz", "lb")` returned `0.004` from `toFixed(3)` where the storage contract yields `0.005`; it now uses `roundNutrition`. Dashboard bars for zero-valued macro targets emitted invalid `aria-valuemax="0"`; the dashboard now omits those bars and retains the target text, matching the tracker. |
| Focused tests | The 11 nutrition/date/profile suites passed 73/73. New assertions cover 37.5 g scaling from a 100 g basis, positive and negative fractional ounce conversion, positive/negative/whole-number display rounding, and zero macro targets. The zero-target and unit-conversion regressions failed before their respective fixes. |
| Release verification | With `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` and fake public placeholder keys, `npm run verify:release` passed lint, typecheck, 641 tests across 131 files, Next.js 16.5.3 production build, 4/4 disposable-runner guard checks, and 25/25 HTTP smoke checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Limits and remaining gates | No database was used. Workout completion/set-race migration runtime verification and remaining two-user Auth/RLS checks still need an already available disposable local Supabase/Auth stack with synthetic accounts. No hosted service, production data, or secret was accessed. |

## 2026-12-31 Guard profile and check-in RPC signature parity

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `58441dee2719feef985e72a8c1fb9794fcea178a`, matching `origin/main`. |
| Stack availability | Docker daemon 29.9.2 is available, but no containers are running. The Supabase CLI, `psql`, and `pg_isready` are unavailable; there are no listeners on local ports 54321–54324. No database or container was changed and no hosted service was contacted. |
| Source-contract finding | Existing tests assert caller identity, definer/search-path protections, and grants for the four required profile/check-in RPCs. They did not compare SQL signature argument names/types and return types to generated `Database.public.Functions`. The current SQL signatures and application calls match the generated types; no mismatch was found. Added a focused migration/type parity assertion. |
| Focused checks | `npm run test -- src/lib/supabase/profile-checkin-rpc-migration-contract.test.ts` passed 2/2. `npm run typecheck` passed. |
| Release verification | With fake loopback-only Supabase public settings, `npm run verify:release` passed lint, typecheck, 636 tests across 131 files, Next.js 16.5.3 build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Remaining gates | Reset callback/update-password, two-user export/RLS isolation, and the workout set completion race migration remain unverified without an already available disposable local Supabase/Auth stack. No hosted service or production data was accessed. |

## 2026-12-31 Align sign-in password guidance

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `f30a8f80ddb176e929bae19372023e5d5710a6c8`, matching `origin/main`. |
| Reproduced mismatch | Local Chromium showed “At least 8 characters” on login although `loginSchema` accepts any non-empty password; the existing schema test accepts `pass`. The shared password field now supports a hint override, and login uses “Enter your password.” Registration and reset retain the minimum-length hint. |
| Focused tests | `npm run test -- src/features/auth/components/login-form.test.ts src/features/auth/schemas.test.ts` passed 5/5. |
| Release verification | With fake loopback-only Supabase public settings, `npm run verify:release` passed lint, typecheck, 635 tests across 131 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. A first run without public settings failed at build because `/onboarding` requires configuration; no Supabase request was made. |
| Local browser checks | Post-fix headless Chromium/Playwright checked invalid login, registration, and forgot-password feedback at 320px and 390px, the password visibility control, and document width. There were no page errors, Auth requests, off-origin requests, or horizontal overflow. Signed-out `/reset-password` redirected to `/login?next=%2Freset-password`. |
| Limits | No local Supabase CLI or port 54321 listener was available, so an authenticated reset session and successful password update were not tested. Only invalid synthetic values were used. No hosted Supabase, production data, secrets, or email delivery were accessed. |

## 2026-12-31 Clarify nutrition CSV export scope

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `30a27f68cc926a9da6b49f9dbff0671cd2bf1ef4`, matching `origin/main`; GitHub Actions run [52959992493](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52959992493) passed on that SHA before the copy change. |
| Authorization | The route authenticates before constructing the query client, passes the verified `user.id` into the exporter, and ignores a spoofed `userId` query parameter. Profile rows filter on `id`; other user tables filter on `user_id`, with favorites additionally partitioned by provider. Existing synthetic route tests assert these calls. |
| Scope and copy finding | Account JSON reads current user-owned application tables except `account_deletion_requests` and adds the authenticated id/email; shared `exercise_library`, passwords, internal service records, and backups are excluded. Nutrition CSV exports 12 summary columns from a fuller food-log row. The UI described workout CSVs as summaries but omitted the equivalent nutrition limitation. The copy now identifies the omitted brand, serving/nutrient-basis, source, and estimation details and points to Account JSON. |
| Serialization, bounds, and cancellation | CSV fields are quoted and spreadsheet formula prefixes escaped. Export paging uses 250 rows and advancing cursors, forwards cancellation, and enforces 10,000 rows/16 MiB. Success attachments are `private, no-store` and `nosniff`. |
| Focused tests | `npm run test -- src/app/api/account/export/route.test.ts src/features/account/data-export.test.ts src/features/account/downloads.test.ts` passed 23/23 across 3 files. Coverage includes ownership, spoofed ids, invalid dates, timezone filtering, favorites, pagination, cancellation, limits, safe CSV text, and the updated copy. |
| Release verification | `npm run verify:release` passed with synthetic localhost Supabase public configuration: lint, typecheck, 634 tests across 130 files, production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Live Supabase and authenticated browser checks were skipped. |
| Limits | These tests use synthetic/mocked data and do not establish live RLS behavior or verify a full export against a real database. No hosted service, production data, or secrets were accessed. Account-deletion request metadata remains outside the export as internal service data; no deletion behavior changed. |

## 2026-12-31 Prevent caching auth callback redirects

| Check | Result |
| --- | --- |
| Starting checkout | Before edits, clean `main` at `99fdefac7050a46f95ba665073b058b88f452050`, matching `origin/main`; GitHub Actions run [52957429658](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52957429658) passed on that SHA. |
| Cache/security source review | On installed Next.js 16.5.3, reviewed route handlers, Cache Components, authentication/data security, public-folder caching, prefetching, self-hosting, Server Actions, cookies, and router-cache docs. Authenticated routes use request-time auth; `/api/:path*` has `private, no-store`; no shared private data cache or offline response cache was found. |
| Reproduced gap | Before the fix, a local production request to `/auth/callback?next=%2Freset-password` returned HTTP 307 with no `Cache-Control`. The route’s successful code-exchange branch uses the same redirect helper after creating the auth session cookie. Adding focused expectations produced 4 failing callback assertions before the header fix. |
| Focused regression tests | `npm run test -- src/app/auth/callback/route.test.ts src/components/layout/service-worker.test.ts src/features/workouts/rest-timer-store.test.ts src/app/api/account/export/route.test.ts src/app/api/nutrition/search/route.test.ts` passed 34/34 across 5 files. |
| Release verification | `npm run verify:release` passed using synthetic localhost Supabase public configuration: lint, typecheck, 634 tests across 130 files, production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. The HTTP smoke now asserts the callback redirect is `private, no-store`. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Browser storage and limits | Only theme preference is in `localStorage`; `sessionStorage` contains workout rest-timer duration/deadline state keyed by workout UUID. The service worker caches only `/offline.html`; no user response is cached. No live account, hosted DB, or deployed CDN was accessed, so real two-user switching and intermediary/CDN behavior remain unverified. |
| Scope | Added endpoint-specific `private, no-store` on auth callback redirects plus focused unit and production HTTP coverage. |

## 2026-12-31 Audit runtime dependencies and license metadata

| Check | Result |
| --- | --- |
| Checkout and prior CI | Audited clean `main` at `8ce8d9470db32caa0125baaaa24572d2c59206eb`, matching `origin/main`. GitHub Actions run [52956462997](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52956462997) passed on that SHA before this documentation checkpoint. |
| Production dependency advisories | `npm audit --omit=dev --json` completed successfully and reported 0 vulnerabilities across all severities. |
| All dependency advisories | `npm audit --json` completed successfully and reported 0 vulnerabilities across all severities. |
| Installed and locked dependencies | `npm ls --depth=0` succeeded. Lockfile v3 root name/version and direct dependency declarations match `package.json`; installed top-level versions satisfy their declarations. No dedicated dependency audit script exists. |
| License metadata | `package.json` has no `license` field and no tracked top-level LICENSE/COPYING file exists. The README and release-readiness report already record that the owner has not selected an open-source license; no terms were inferred or added. |
| Scope | No dependency or source change was warranted. Registry advisory results do not prove the absence of unknown or undisclosed vulnerabilities. No hosted Supabase, production data, secrets, deployment, or automation settings were accessed or changed. |

## 2026-12-31 Review mobile nutrition summary layout

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `89345c821217f6ad2606ba6f9ff53b25a1c8de91`, matching `origin/main`; GitHub Actions run [52955546974](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52955546974) passed. |
| Responsive source review | Reviewed `TodayNutritionSummary`, its authenticated dashboard caller, responsive breakpoints, macro label/value markup, calorie ring, and Log food action. Existing source stacks the ring above the macro row, allows the action row to wrap, and gives macro values wrapping text. No current source-level overlap defect was reproduced. |
| Focused test | `npm run test -- src/features/nutrition/components/today-nutrition-summary.test.ts` passed 4/4. The test uses deterministic component data and verifies structure/utility classes, not rendered pixels. |
| Browser verification limit | No disposable onboarded account credentials or safe read-only dashboard route were supplied. `tests/e2e/responsive-local.mjs` requires account credentials and performs meal writes. No session was fabricated or login attempted, so the screenshot’s exact mobile viewport geometry remains unverified. |
| Scope | No source change was made. No hosted database or production data was accessed. |

## 2026-12-31 Verify ATHLEAT browser and installed-app identity

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `3e5d51bf583b3bb602dde6365fcfea617435de55`, matching `origin/main`; GitHub Actions run [52954257186](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52954257186) passed. |
| Metadata and asset references | Root title/application name and manifest name identify ATHLEAT; theme color matches the manifest. Favicon, 192×192 icon, 512×512 icon, and Apple icon references resolve to the existing ATHLEAT pulse assets. Default Next/Vercel scaffold SVGs are present in `public` but are not referenced by app identity. No MLN reference or missing asset was found. |
| Focused test | `npm run test -- src/app/manifest.test.ts src/app/root-layout.test.ts` passed 3/3. |
| Local browser and HTTP | Local headless Chromium/Playwright loaded public `/login` without auth: 200, title `ATHLEAT — Blue Edition`, application name ATHLEAT, no MLN text. Favicon, manifest, 192×192 icon, and 512×512 icon returned 200. Shared Cloud browser initialization failed; local headless Chromium was available. |
| `npm run verify:release` | Passed lint, typecheck, 634 tests across 130 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 production HTTP smoke checks with synthetic loopback Supabase values. Live Supabase and authenticated/provider checks were skipped. |
| Scope | No code or metadata change was needed. No sign-in was attempted and no hosted data or secrets were accessed. |

## 2026-12-31 Audit authentication and RLS contracts

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `76102358a88c7eb67cd8ec336d490f7665478f51`, matching `origin/main`; GitHub Actions run [52953098944](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52953098944) passed. |
| Auth flow review | Reviewed register/login, session refresh, callback, logout, forgot/reset password, server-side `getAuthenticatedUser`, and representative protected routes/actions. Safe-relative redirects and account-neutral reset success are present. Authenticated server paths use `auth.getUser()`; the proxy uses `getClaims()` and forwards refresh cookies. |
| Profile/RLS/RPC review | Reviewed profile ownership and `save_profile_and_goals`, major user-owned public tables, SECURITY DEFINER grants/search paths, signup trigger, and metric-default migration. The profile trigger is created before the later direct-API revoke; no grant was changed. Latest profile default is `metric` and does not rewrite existing preferences. Static source contracts do not prove runtime RLS isolation or signup-trigger execution. |
| Focused synthetic tests | The focused auth/profile/RLS/migration command passed 55/55 across 12 files. It includes mocked flow tests and migration-source contracts; it did not use a database or hosted service. |
| Unverified gates | `supabase` and `psql` are unavailable, Docker has no running containers, and port 54321 is unavailable. Two-user RLS isolation, trigger execution after the revoke migration, and live session behavior remain unverified. No hosted data, secrets, database, or grants were accessed. |
| Automation | The hourly automation remains paused with inherited environment selection empty. No scheduler attachment control is available in this task, so it was left paused. |

## 2026-12-31 Audit account deletion and recovery window

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `23412f80bb6b78e04b174bfebf8141af62b97fa7`, matching `origin/main`; GitHub Actions run [52952136736](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52952136736) passed. |
| Static review | Reviewed deletion request/cancel RPCs, RLS, schema references, purge RPC and route, settings deadline/cancel UI, and available storage/email paths. Source uses a seven-day `timestamptz` deadline; cancel requires a future deadline and purge uses the complementary due predicate. Cron is bearer-protected, service-role-only, lock-skipping and limited to 50 requests. The UI shows the UTC deadline and discloses backup retention. No email or Supabase Storage object use was found in application source. No deterministic defect was reproduced. |
| Focused synthetic tests | `npm run test -- src/features/account/account-deletion-migration-contract.test.ts src/features/account-deletion/actions.test.ts src/app/api/cron/account-deletions/route.test.ts src/features/account-deletion/panel.test.ts` passed 22/22 across 4 files. Tests are source-contract, mocked action/route, and rendered-panel checks; they are not database integration tests. |
| Database and timezone proof | No `supabase` or `psql` CLI, running Docker container, or local 54321 listener is available. The repository has no Supabase database timezone configuration. Exact boundary execution, DST elapsed-duration behavior, RLS/FK runtime behavior, concurrent workers, and rollback on partial failure remain unverified. No hosted/shared database was contacted. |
| Scheduler | Per the verified task context, the hourly scheduler is paused and expired at 18:00 Asia/Manila with no environment attached. This checkout has no scheduler attachment control; it was left paused. |

## 2026-12-31 Recheck current release gate and workout Progress

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `5e182c549c87d00bb0d450a9f8da8a22a728afc9`, matching `origin/main`. GitHub Actions run [52951002851](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52951002851) passed on this SHA. |
| Workout → history → Progress review | Reviewed workout set save/completion, workout detail loading, saved workout timezones, and Progress aggregation. Existing tests cover filtering completed, unfinished, invalid, warm-up, and bodyweight sets. No deterministic defect was reproduced in the reviewed paths; database race and authenticated browser behavior remain unverified. |
| `npm run verify:release` | Passed lint, typecheck, 634 tests across 130 files, Next.js 16.5.3 production build, 4/4 disposable-runner guard tests, and 25/25 production HTTP smoke checks with synthetic loopback Supabase values. Live Supabase and authenticated browser/external-provider checks were skipped. |
| Local database and next gate | `supabase` and `psql` are unavailable, Docker has no running containers, and port 54321 is unavailable. Do not apply `20261230110000_protect_completed_workout_set_races.sql` without an already available disposable local Supabase database and synthetic accounts. No hosted database or production data was accessed. |

## 2026-12-31 Cancel abandoned AI meal estimates

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `e0ab19a898958cd3256b25ee8f5c4239955242f0`, matching `origin/main`; GitHub CI run [52948584801](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52948584801) passed. |
| Audit and change | The route authenticates and validates before quota/provider work, forwards cancellation, and returns provider failures as errors. Structured response parsing rejects unsupported facts and signs returned estimates. The client composer now aborts an in-flight estimate on unmount and synchronously blocks a duplicate estimate submission. The save action verifies tokens and inserts rows scoped to the authenticated user, selected meal, local date, and profile timezone. |
| Failure and duplicate review | A mocked provider 503 remains an error; an invalid signed estimate token returns failure and does not call the insert. The UI disables the save button while its transition is pending. The save action is not persistently idempotent across repeated independent requests; browser double-submit behavior was not verified without local synthetic Auth/database. |
| Focused tests | Four focused suites passed 41/41 with mocked providers and Supabase. The save-action test verifies the selected `2026-11-05` lunch and `Asia/Manila` timezone; no live service was used. |
| `npm run verify:release` | Passed lint, typecheck, 634 tests across 130 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| Local database and remaining gates | `supabase` and `psql` are unavailable; Docker has no running containers; `127.0.0.1:54321` is unavailable. No hosted database/provider was contacted. The workout completion race migration and authenticated/live-provider checks remain open. No usage meter or schedule attachment control was exposed; no reset was requested and the hourly automation remains paused and unverified. |

## 2026-12-31 Fail fast for queued food searches after rate limits

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `7ac4bc0ce06c21e19865ffcf4a98295f6a2baba2`, matching `origin/main`; GitHub CI run [52946722796](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52946722796) passed. |
| Audit and change | The authenticated route rejects USDA search; local Philippine results are checked first and packaged search calls Open Food Facts. Normalized successful queries are cached for five minutes, identical in-flight queries deduplicate, distinct requests are spaced by 6.1 seconds per process, and provider 429/503 responses start a 60-second cooldown. A reproduced issue left already queued distinct requests waiting each pacing slot after a 429. Cooldown now wakes the active wait and queued requests fail promptly without another provider fetch. |
| Focused test | The new regression failed before the fix. `npm run test -- src/services/food-data/providers.test.ts` passed 21/21 after the fix. All provider responses were mocked. |
| `npm run verify:release` | Passed lint, typecheck, 631 tests across 130 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| Scope and remaining gates | No external provider, hosted database, production data, or secrets were accessed. Authenticated/live-provider behavior and the workout completion race migration remain open. No Codex usage meter or schedule attachment control was exposed; no reset was requested and the paused hourly automation was not changed. |

## 2026-12-31 Announce Dashboard data-load failures promptly

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `e78773793fd291289f6a07d8be6918e78e467ce8`, matching `origin/main` after fetch. |
| Change | Dashboard meal-plan and training-schedule load failures now render `role="alert"`; the expected empty states remain informational. |
| Focused test | `npm run test -- 'src/app/(app)/dashboard-feedback.test.ts'` passed 2/2. |
| `npm run verify:release` | Passed lint, typecheck, 630 tests across 130 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| Local database gate | `supabase` and `psql` are unavailable; Docker has no running containers; `127.0.0.1:54321` is unavailable. The workout completion race migration was not applied or tested. No hosted database was contacted. |
| Cloud automation and usage | Cloud status reports the published ATHLEAT environment running and connected. No Codex usage meter or Cloud scheduler attachment control is exposed in this task, so usage availability and the paused hourly automation could not be verified or changed. |

## 2026-12-31 Verify stale meal-plan edit protection on current main

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `578f6433136f94e947577895182c03986ae1c84b`, matching `origin/main`; GitHub CI run [52942233807](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52942233807) passed. |
| Source review | Current Cloud main already submits and validates the original plan snapshot, keys the edit form to it, conditions updates on owner and original values, and requests refresh when no row matches. No source patch was needed; the divergent local commit was not imported. |
| Focused test | `npm run test -- src/features/nutrition/meal-plan-actions.test.ts` passed 6/6. |
| `npm run verify:release` | Passed lint, typecheck, 628 tests across 129 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| Scope and remaining gates | No hosted service was contacted. The workout completion race migration remains blocked without an already available disposable local Supabase stack; authenticated and live-provider checks remain unverified. The scheduled automation attachment remains unresolved. |

## 2026-12-31 Announce calendar profile-load failures promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `995e6431bf07aeccd3afc4242a1a363755192480`, matching `origin/main`; the starting docs-only CI run [52940894907](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52940894907) passed. `.serena/` was not changed. |
| Change | Calendar profile-load failures now render `role="alert"`; partial activity notices remain `role="status"`. |
| Focused test | `npm run test -- src/features/calendar/calendar-page-feedback.test.ts` passed 1/1. |
| `npm run verify:release` | Passed lint, typecheck, 628 tests across 129 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| GitHub CI | Run [52942016194](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52942016194) passed `npm ci` and `npm run verify:release` on `635f0e1`. |
| Scope and remaining gate | No hosted service was contacted. The workout completion race migration remains blocked until an already available disposable local Supabase stack exists. |

## 2026-12-31 Announce failed recent-food lookups promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `062c70e88854fd1f1d7131d6e88b2a7017db230a`, matching `origin/main`; GitHub CI run [52940180474](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52940180474) passed. `.serena/` was not changed. |
| Change | Failed recent-food discovery loads now render `role="alert"`; the expected first-use empty state remains informational. |
| Focused test | `npm run test -- src/features/nutrition/components/nutrition-layout.test.ts` passed 20/20. |
| `npm run verify:release` | Passed lint, typecheck, 627 tests across 128 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| GitHub CI | Run [52940664836](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52940664836) passed `npm ci` and `npm run verify:release` on `d5940e7`. |
| Scope and remaining gate | No hosted service was contacted. The workout completion race migration remains blocked until an already available disposable local Supabase stack exists. |

## 2026-12-31 Announce unavailable weekly meal counts promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `493f66b8f41946840481f9075d467fc630fad7fc`, matching `origin/main`; GitHub CI run [52939543611](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52939543611) passed. `.serena/` was not changed. |
| Change | Failed weekly meal-count loads now render `role="alert"` instead of silently omitting counts. |
| Focused test | `npm run test -- src/features/nutrition/components/data-availability.test.ts` passed 4/4. |
| `npm run verify:release` | Passed lint, typecheck, 626 tests across 128 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| GitHub CI | Run [52940180474](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52940180474) passed `npm ci` and `npm run verify:release` on `062c70e`. |
| Scope and remaining gate | Rechecked locally: `supabase` and `psql` are unavailable; Docker has no running containers; `127.0.0.1:54321` refuses connections. The workout completion race migration remains unapplied. No hosted database was contacted. |

## 2026-12-31 Announce failed consumed-food loads distinctly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `ddda53919eebd11294d3d73f65d55b4519f42b63`, matching `origin/main`; GitHub CI run [52939003431](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52939003431) passed. `.serena/` was not changed. |
| Change | Failed consumed-food loads in the meal planner now render `role="alert"`; the expected no-food state remains unannounced. |
| Focused test | `npm run test -- src/features/nutrition/components/data-availability.test.ts` passed 3/3. |
| `npm run verify:release` | Passed lint, typecheck, 625 tests across 128 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| GitHub CI | Run [52939543611](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52939543611) passed `npm ci` and `npm run verify:release` on `493f66b`. |
| Scope and remaining gate | No hosted service was contacted. The workout completion race migration remains blocked until an already available disposable local Supabase stack exists. |

## 2026-12-31 Announce unavailable saved meals and planner promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `6d1ad9641cdb11f288b84cd87b3eef27c4cb3282`, matching `origin/main`; the starting docs-only CI run [52938559111](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52938559111) passed. `.serena/` was not changed. |
| Change | Failed saved-meal and meal-plan data loads now render `role="alert"`. |
| Focused test | `npm run test -- src/features/nutrition/components/data-availability.test.ts` passed 2/2 with server-rendered fallback assertions. |
| `npm run verify:release` | Passed lint, typecheck, 624 tests across 128 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| GitHub CI | Run [52939003431](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52939003431) passed `npm ci` and `npm run verify:release` on `ddda539`. |
| Scope and remaining gate | No hosted service was contacted. The workout completion race migration remains blocked until an already available disposable local Supabase stack exists. |

## 2026-12-31 Announce unavailable workout schedule and routines promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `f62c01242d931433638f87e8395ced141f7afcf6`, matching `origin/main`; the starting docs-only CI run [52937772233](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52937772233) passed. `.serena/` was not changed. |
| Change | Initial schedule and saved-routine load failures now render `role="alert"`. |
| Focused test | `npm run test -- src/features/workouts/components/training-layout.test.ts` passed 10/10. |
| `npm run verify:release` | Passed lint, typecheck, 622 tests across 127 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| GitHub CI | Run [52938390079](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52938390079) passed `npm ci` and `npm run verify:release` on `c7cd651`. |
| Scope and remaining gate | No hosted service was contacted. The workout completion race migration remains blocked until an already available disposable local Supabase stack exists. |

## 2026-12-31 Announce deletion purge misconfiguration promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `a35f3d1ff68ba386e01a4cbab848e5fa4f4e65af`, matching `origin/main`; latest report CI run [52936779920](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52936779920) passed. `.serena/` was not changed. |
| Change | An active deletion request waiting on missing server-side purge configuration now renders an alert. |
| Focused test | `npm run test -- src/features/account-deletion/panel.test.ts` passed 7/7. |
| `npm run verify:release` | Passed lint, typecheck, 622 tests across 127 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| GitHub CI | Run [52937448989](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52937448989) passed `npm ci` and `npm run verify:release` on `90cc636`. |
| Scope and remaining gate | No hosted service was contacted. The workout completion race migration remains blocked until an already available disposable local Supabase stack exists. |

## 2026-12-31 Current dependency advisory audit

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `845b4393cf709b48f6c88d17e9a75358eeeaf3b6`, matching `origin/main`; the preceding docs-only CI run [52936045200](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52936045200) passed. `.serena/` was not changed. |
| `npm audit --no-fund` | Passed with 0 vulnerabilities. No package install or lockfile change was performed. |
| Scope and remaining gate | Rechecked locally: `supabase` and `psql` are unavailable; Docker is installed but no containers are running; a request to `127.0.0.1:54321` returned HTTP 000 with connection refused. The workout completion race migration remains blocked until an already available disposable local Supabase stack exists. No hosted database was contacted. |

## 2026-12-31 Announce nutrition tracker failures promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `cc0e24321e01e466de5471b2fdb0075e517fb17f`, matching `origin/main`; the starting docs-only CI run [52935102498](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52935102498) passed. `.serena/` was not changed. |
| Change | Nutrition tracker action errors now use `role="alert"`; no-result and partial-provider guidance, serving-unit warnings, and successes remain statuses. |
| Focused test | `npm run test -- src/features/nutrition/components/nutrition-layout.test.ts` passed 19/19. |
| `npm run verify:release` | Passed lint, typecheck, 621 tests across 127 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| GitHub CI | Run [52935840103](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52935840103) passed `npm ci` and `npm run verify:release` on `a50f5d8`. |
| Scope and remaining gate | No database or hosted service was contacted. The workout completion race migration remains blocked until an already available disposable local Supabase stack exists. |

## 2026-12-31 Announce workout tracker action failures promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `dc630c6d698e136fb3d8a4f7e28d46d4f4d988cb`, matching `origin/main`; the starting docs-only CI run [52934324439](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52934324439) passed. `.serena/` was not changed. |
| Change | Workout action, unit-save, custom-exercise, and reorder failures now use `role="alert"`; confirmations stay `role="status"`. |
| Focused test | `npm run test -- src/features/workouts/components/training-layout.test.ts` passed 10/10. |
| `npm run verify:release` | Passed lint, typecheck, 620 tests across 127 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| GitHub CI | Run [52934901580](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52934901580) passed `npm ci` and `npm run verify:release` on `56f33f0`. |
| Scope and remaining gate | No database or hosted service was contacted. The workout completion race migration remains blocked until an already available disposable local Supabase stack exists. |

## 2026-12-31 Announce unavailable nutrition favorites promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `29365afb3c7cdc1622eb73ec5ca05b2a44f24ba0`, matching `origin/main`; the starting docs-only CI run [52933571901](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52933571901) passed. `.serena/` was not changed. |
| Change | Unavailable favorite foods now use `role="alert"`; normal available and empty states remain unchanged. |
| Focused test | `npm run test -- src/features/nutrition/components/favorite-foods.test.ts` passed 1/1. |
| `npm run verify:release` | Passed lint, typecheck, 619 tests across 127 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| GitHub CI | Run [52934058563](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52934058563) passed `npm ci` and `npm run verify:release` on `2ea556f`. |
| Scope and remaining gate | No database or hosted service was contacted. The workout completion race migration remains blocked until an already available disposable local Supabase stack exists. |

## 2026-12-31 Announce account deletion status failures promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `e071e177d18635da6884eb0f67af225775cc76a3`, matching `origin/main`; the starting docs-only CI run [52932794911](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52932794911) passed. `.serena/` was not changed. |
| Change | Account deletion status load failures now use `role="alert"` and retain the message that account data was not changed. |
| Focused test | `npm run test -- src/features/account-deletion/panel.test.ts` passed 6/6. |
| `npm run verify:release` | Passed lint, typecheck, 618 tests across 126 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| GitHub CI | Run [52933287650](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52933287650) passed `npm ci` and `npm run verify:release` on `aee2564`. |
| Scope and remaining gate | No database or hosted service was contacted. The workout completion race migration remains blocked until an already available disposable local Supabase stack exists. |

## 2026-12-31 Announce routine and schedule failures promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `a20a331b3bb4bd986ed8c285aaf009fb44153512`, matching `origin/main`; the starting docs-only CI run [52931897028](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52931897028) passed. `.serena/` was not changed. |
| Change | Returned and thrown workout routine/schedule action errors now use `role="alert"`; success confirmations remain statuses. The unavailable-template error also uses an alert. |
| Focused test | `npm run test -- src/features/workouts/components/training-layout.test.ts` passed 9/9. |
| `npm run verify:release` | Passed lint, typecheck, 617 tests across 126 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| GitHub CI | Run [52932557484](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52932557484) passed `npm ci` and `npm run verify:release` on `efbfee0`. |
| Scope and remaining gate | No database or hosted service was contacted. The workout completion race migration remains blocked until an already available disposable local Supabase stack exists. |

## 2026-12-31 Announce dashboard load failures promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `39f1aaf3fd4fb3613eb6c92fabbabe0e7e3f2fcb`, matching `origin/main`; the starting docs-only CI run [52931110440](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52931110440) passed. `.serena/` was not changed. |
| Change | Nutrition and workout dashboard summary load failures now use `role="alert"`; normal summary and empty states are unchanged. |
| Focused tests | The nutrition and workout summary suites passed 5/5. Rendered failure notices are checked for alert semantics. |
| `npm run verify:release` | Passed lint, typecheck, 616 tests across 126 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| GitHub CI | Run [52931666446](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52931666446) passed `npm ci` and `npm run verify:release` on `e040669`. |
| Scope and remaining gate | No database or hosted service was contacted. The workout completion race migration remains blocked until an already available disposable local Supabase stack exists. |

## 2026-12-31 Announce barcode camera failures promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `9d655788b910a9145b6f559fa5c700d0505a11d3`, matching `origin/main`; the starting docs-only CI run [52930112908](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52930112908) passed. `.serena/` was not changed. |
| Change | Camera progress and the expected no-barcode result remain `role="status"`. Missing secure camera access, unsupported detection, and thrown scan errors now use `role="alert"`. |
| Focused test | `npm run test -- src/features/nutrition/components/barcode-camera.test.ts` passed 3/3. Server-rendered feedback markup and source-path classification are covered. |
| `npm run verify:release` | Passed lint, typecheck, 614 tests across 125 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with synthetic loopback Supabase values. Live Supabase, authenticated browser, and external providers were skipped. |
| GitHub CI | Run [52930882555](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52930882555) passed `npm ci` and `npm run verify:release` on `cb5266e`. |
| Scope and remaining gate | No camera hardware, provider, database, hosted service, or production data was accessed. The workout completion race migration remains blocked until an already available disposable local Supabase stack exists. |

## 2026-12-31 Clear stale food selection before a new lookup

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `71bd57f32e09ea7872443408385c42ead664df0b`, matching `origin/main` before this change; `.serena/` was not changed. CI run [52928989158](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52928989158) passed on the starting checkpoint. |
| Change | Valid text searches and barcode lookups now clear a previously selected local or custom food before loading new results. Invalid input leaves the selection intact. Search cache, rate limiting, and in-flight deduplication were unchanged. |
| Focused test | `npm run test -- src/features/nutrition/components/nutrition-layout.test.ts` passed 18/18; source assertions cover both valid request paths and validation ordering. |
| `npm run verify:release` | Passed lint, typecheck, 611 tests across 124 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and provider stages were skipped. |
| GitHub CI | Run [52929885274](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52929885274) passed `npm ci` and `npm run verify:release` on `dfd8882`. |
| Scope and remaining gate | No database or hosted service was contacted. Actual nutrition logging and barcode provider behavior remain unverified in authenticated local Supabase. |

## 2026-12-31 Scheduled ATHLEAT Cloud run handoff blocker

| Check | Result |
| --- | --- |
| Automation run history | The 4:00 PM Asia/Manila run completed blocked. The `automations_peek` result confirmed that the inherited Cloud workspace lacked ATHLEAT checkout, Git, `AGENTS.md`, `docs/CONTINUATION.md`, and `docs/TESTING_REPORT.md`; it made no edits and ran no tests. Environment selection is inherited and the environments are unavailable. |
| Recovery | No automation schedule/run inspection or editing control is exposed in this Cloud thread. No replacement or duplicate was created; work continues in the current ATHLEAT Cloud checkout. |

## 2026-12-31 Announce workout set save failures promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from `main` at `f020e8ff41a945c805fa300b1b7b820673705584`, matching `origin/main` before this change; the worktree was otherwise clean and `.serena/` was not changed. |
| Change | Local workout set save errors now use `role="alert"`, and clear the parent status to prevent duplicate announcements. Ordinary success feedback remains separate. |
| Focused test | `npm run test -- src/features/workouts/components/training-layout.test.ts` passed 8/8; source assertions cover result-error and thrown-error paths, alert markup, and clearing parent feedback. |
| `npm run verify:release` | Passed lint, typecheck, 610 tests across 124 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with synthetic loopback Supabase values. Live Supabase, authenticated browser, and provider stages were skipped. |
| GitHub CI | Run [52928566310](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52928566310) passed `npm ci` and `npm run verify:release` on `6ca39ba`. |
| Scope and remaining gate | No database or hosted service was contacted. Set-save behavior against authenticated Supabase and the completed-workout race migration remain unverified without an already available disposable local stack. |

## 2026-12-31 Announce account deletion failures promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `51afcf185974bc0687bcef8d23214c2b98cc60ab`, matching `origin/main` before this change; `.serena/` was not changed. |
| Change | The account deletion panel now announces the explicit request failure as an alert while keeping confirmation notices as polite status messages. |
| Focused test | `npm run test -- src/features/account-deletion/panel.test.ts` passed 5/5; rendered HTML checks the error alert and confirmation status. |
| `npm run verify:release` | Passed lint, typecheck, 609 tests across 124 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with synthetic loopback Supabase values. Live Supabase, authenticated browser, and provider stages were skipped. |
| GitHub CI | Run [52926920838](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52926920838) passed `npm ci` and `npm run verify:release` on `f020e8f`. |
| Scope and remaining gate | No database or hosted service was contacted. The workout completion race migration remains unapplied while no already available disposable local Supabase stack is present. |

## 2026-12-31 Announce account download errors promptly

| Check | Result |
| --- | --- |
| Starting checkout | Continued from clean `main` at `2797e5b23b994b6e4eac17126d46e0a1e6e84fda`, matching `origin/main` before this change; `.serena/` was not changed. |
| Change | Account download failure messages now render through `AccountDownloadFeedback` with `role="alert"`. |
| Focused tests | `npm run test -- src/features/account/downloads.test.ts src/features/account-deletion/panel.test.ts` passed 7/7. `react-dom/server` rendered the feedback components for alert/status assertions; no browser interaction was exercised. |
| `npm run verify:release` | Passed lint, typecheck, 609 tests across 124 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with synthetic loopback Supabase values. Live Supabase, authenticated browser, and provider stages were skipped. |
| GitHub CI | Run [52926920838](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52926920838) passed `npm ci` and `npm run verify:release` on `f020e8f`. |
| Scope and remaining gate | No database or hosted service was contacted. The workout completion race migration remains unapplied while no already available disposable local Supabase stack is present. |

## 2026-12-31 Clear stale registration confirmation on retry

| Check | Result |
| --- | --- |
| Starting checkout | Started from clean `main` at `a52b1dc06ca886a855788be758d7914b985d5d00`, matching `origin/main`; `.serena/` was not changed. |
| Change | Registration retries now clear an earlier success confirmation before issuing a new signup request, so a failed retry cannot leave stale success feedback visible. |
| Focused test | `npm run test -- src/features/auth/components/register-form.test.ts` passed 1/1; the contract verifies reset ordering before `auth.signUp`. |
| `npm run verify:release` | Passed lint, typecheck, 607 tests across 124 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with synthetic loopback Supabase values. Live Supabase, authenticated browser, and provider stages were skipped. |
| GitHub CI | Run [52925147520](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52925147520) passed `npm ci` and `npm run verify:release` on `f5128b1`. |
| Scope and remaining gate | No database or hosted service was contacted. Migration `20261230110000_protect_completed_workout_set_races.sql` remains unapplied because no already available disposable local Supabase stack is present; the CLI/database blocker is recorded below. |

## 2026-12-31 Exercise catalog seed migration contract

| Check | Result |
| --- | --- |
| Starting checkout | Continued on clean `main` at `e4d1b997a078ec9b21866ba03be60e03d637eab4`, matching `origin/main`; `.serena/` was absent and untouched. |
| Change | Added an offline contract for all 14 exercise seed slugs, uniqueness, the schema's unique slug key, and rerunnable `ON CONFLICT (slug) DO NOTHING` behavior. The SQL migration was unchanged. |
| Focused tests | `npm run test -- src/features/workouts/exercise-catalog-seed-migration-contract.test.ts` passed 2/2. |
| `npm run verify:release` | Passed lint, typecheck, 606 tests across 123 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using synthetic loopback Supabase values. Live Supabase, authenticated browser, and provider stages were skipped. |
| GitHub CI | Run [52923453046](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52923453046) passed `npm ci` and `npm run verify:release` on `6a3be06`. |
| Scope and remaining gate | No database or hosted service was contacted. Migration application and live seed visibility remain blocked until an already available disposable local Supabase stack exists. |

## 2026-12-31 Workout completion race migration gate

| Check | Result |
| --- | --- |
| Source review | Reviewed `20261230110000_protect_completed_workout_set_races.sql`; it locks and checks the parent workout, preserves cascade-trigger handling, and keeps workout-set ownership and exercise linkage immutable. The existing disposable integration script contains concurrent set update/delete versus completion scenarios. |
| Focused source contract | `npm run test -- src/features/workouts/migration-contract.test.ts` passed 14/14. It checks repository SQL and the presence of the integration scenarios. |
| Migration application and live race | Blocked. The preceding Cloud check found no Supabase CLI or `psql`, no running Docker containers, and no listener at `127.0.0.1:54321`. The migration was not applied; hosted Supabase was not contacted. |
| Next gate | Apply and execute the migration with synthetic accounts only on an already available disposable local Supabase stack. No tool installation is authorized. |

## 2026-12-31 Cancel disconnected account exports

| Check | Result |
| --- | --- |
| Starting checkout | Continued on clean `main` at `edf0c08ff64d86370e3e5d5017c255ad39e3dcff`, matching `origin/main`; `.serena/` was absent and untouched. |
| Change | The export route now short-circuits cancelled requests and passes the request signal to every paged Supabase query, including timezone and favorite-provider reads. Cancellation returns an empty 499 response. |
| Focused tests | `npm run test -- src/app/api/account/export/route.test.ts src/features/account/data-export.test.ts` passed 21/21. Query builders were local mocks. |
| `npm run verify:release` | Passed lint, typecheck, 604 tests across 122 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with synthetic loopback Supabase values. Live Supabase, authenticated browser, and provider stages were skipped. |
| GitHub CI | Run [52922324136](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52922324136) passed `npm ci` and `npm run verify:release` on commit `846b4ba`. |
| Scope and remaining gate | No database or hosted service was contacted. Authenticated export, live RLS, and local Supabase/Auth behavior remain unverified. |

## 2026-12-31 Cancel disconnected nutrition provider requests

| Check | Result |
| --- | --- |
| Starting checkout | Continued on clean `main` at `bfa9a28b87f23b3d3d2ce945adc0985f9b3460f0`, matching `origin/main`; `.serena/` was absent and untouched. |
| Change | Barcode and provider-detail API routes now short-circuit cancelled requests, pass request signals to provider adapters, and return an empty 499 response after cancellation. USDA and Open Food Facts detail calls combine caller cancellation with the existing 8-second timeout. |
| Focused tests | The two route suites and mocked adapter cancellation suite passed 11/11. No external provider was contacted. |
| `npm run verify:release` | Passed lint, typecheck, 601 tests across 122 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with synthetic loopback Supabase values. Live Supabase, authenticated browser, and provider stages were skipped. |
| GitHub CI | Run [52921410736](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52921410736) passed `npm ci` and `npm run verify:release` on `edf0c08`. |
| Scope and remaining gate | No database or hosted service was contacted. The disposable local Supabase/Auth stack remains unavailable; live provider and authenticated database behavior are unverified. |

## 2026-12-31 Bound Auth callback code size

| Check | Result |
| --- | --- |
| Starting checkout | Continued on clean `main` at `fd9c03801702edabc9b5796de7115fc0aa646940`, matching `origin/main`; `.serena/` was absent and untouched. |
| Change | The public callback now rejects authorization codes longer than 2,048 characters before creating a Supabase client. No database was contacted. |
| Focused tests | `npm run test -- src/app/auth/callback/route.test.ts` passed 7/7, including an oversized synthetic code with no client initialization. |
| `npm run verify:release` | Passed lint, typecheck, 590 tests across 119 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks including public security headers. Live Supabase, Auth, and external-provider stages were skipped. |
| Scope and remaining gate | No hosted service or production data was contacted. Live Auth and database behavior remain unverified without the disposable local stack. |

## 2026-12-31 Open Food Facts image URL allowlist

| Check | Result |
| --- | --- |
| Starting checkout | Continued on `main` at `ff83b5a0be9a26d62eea5ae19c168ef3c7d628a8`, matching `origin/main`; `.serena/` was absent and untouched. |
| URL validation | Valid HTTPS image URLs on `images.openfoodfacts.org` were retained; HTTP, unrelated/lookalike hosts, user-info host confusion, and `javascript:` were rejected. Product responses were mocked. |
| Focused tests | `npm run test -- src/services/food-data/open-food-facts-image-url-validation.test.ts` passed 6/6. No provider was contacted. |
| `npm run verify:release` | Passed lint, typecheck, 589 tests across 119 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with public-route security headers. Live Supabase, Auth, and external-provider stages were skipped. |
| GitHub CI | Run [52919626678](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52919626678) passed `npm ci` and `npm run verify:release` on commit `fd9c038`. |
| Scope and remaining gate | No database, hosted service, or production data was contacted. Live provider and authenticated database behavior remain unverified. |

## 2026-12-31 Provider identifier outbound-request guard

| Check | Result |
| --- | --- |
| Starting checkout | Continued on `main` at `a772331fdbaa95c802fc7c13119cfa323d779980`, matching `origin/main`; `.serena/` was absent and untouched. |
| Regression | Both USDA and Open Food Facts detail adapters returned 400 for a URL-shaped provider ID and made zero `fetch` calls. No external provider was contacted. |
| Focused tests | `npm run test -- src/services/food-data/provider-detail-id-validation.test.ts` passed 2/2. |
| `npm run verify:release` | Passed lint, typecheck, 583 tests across 118 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks, including public-route security headers. Live Supabase, Auth, and external-provider stages were skipped. |
| GitHub CI | Run [52918994790](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52918994790) passed `npm ci` and `npm run verify:release` on commit `906d609`. |
| Scope and remaining gate | No hosted service, database, or production data was contacted. Authenticated provider and database integration remain unverified. |

## 2026-12-31 Public route security headers

| Check | Result |
| --- | --- |
| Starting checkout | Continued on clean `main` at `4af6c971512c3df5cab58f5ea2bea63de84f5c7b`; `.serena/` was absent and untouched. |
| Finding and change | Added global `nosniff`, frame denial, and strict-origin-when-cross-origin referrer headers. The production HTTP smoke now asserts all three on every checked route while preserving API `private, no-store`. |
| Smoke script syntax | `node --check tests/integration/production-http-smoke.mjs` passed. |
| `npm run verify:release` | Passed lint, typecheck, 581 tests across 117 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks including the new header assertions. Live Supabase, Auth, and external-provider stages were skipped. |
| GitHub CI | Run [52918420747](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52918420747) passed `npm ci` and `npm run verify:release` on commit `a772331`. |
| Scope and remaining gate | No database, hosted service, or production data was contacted. Live Auth and database behavior remain unverified. |

## 2026-12-31 SECURITY DEFINER migration inventory

| Check | Result |
| --- | --- |
| Starting checkout | Continued on `main` at `468a5946ab8dc0070aae24399b06ca62c349e9ea`, matching `origin/main`; `.serena/` was absent and untouched. |
| Contract coverage | Added a migration-chain inventory that matches all 10 current `SECURITY DEFINER` functions, requires an empty `search_path`, and requires `PUBLIC` and `anon` execute revokes. No SQL source defect was found. |
| Focused tests | `npm run test -- src/lib/supabase/security-definer-migration-inventory.test.ts` passed 2/2. No database was contacted. |
| `npm run verify:release` | Passed lint, typecheck, 581 tests across 117 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using CI's synthetic loopback Supabase values. Live Supabase, Auth, and external-provider stages were skipped. |
| GitHub CI | Run [52917544104](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52917544104) passed `npm ci` and `npm run verify:release` on commit `f6739dd`. |
| Scope and remaining gate | No hosted service or production data was contacted. Effective grants and live Auth behavior remain unverified without disposable local Supabase/Auth. |

## 2026-12-31 Workout table owner-access contract

| Check | Result |
| --- | --- |
| Starting checkout | Continued on clean `main` at `c8bf31999bdc723f98d665de5e0e59628900a66c`, matching `origin/main`; `.serena/` was absent and untouched. |
| Contract coverage | Added source-only checks for RLS and authenticated CRUD grants on `custom_exercises`, `workouts`, `workout_exercises`, and `workout_sets`, plus all effective CRUD owner policies and active-workout predicates for exercise/set mutations. No SQL source defect was found. |
| Focused tests | `npm run test -- src/features/workouts/workout-table-access-migration-contract.test.ts` passed 2/2. No database was contacted. |
| `npm run verify:release` | Passed lint, typecheck, 579 tests across 116 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using CI's synthetic loopback Supabase values. Live Supabase, Auth, and external-provider stages were skipped. |
| GitHub CI | Run [52916454463](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52916454463) passed `npm ci` and `npm run verify:release` on commit `04d84fd`. |
| Scope and remaining gate | No hosted service or production data was contacted. Effective grants and cross-user RLS behavior remain unverified without a disposable local Supabase/Auth stack. |

## 2026-12-31 Meal-plan table access contract

| Check | Result |
| --- | --- |
| Starting checkout | Continued on clean `main` at `27b9d5c29953e081182b112f973bfcf1c4a72d4c`; `.serena/` was absent and untouched. |
| Contract coverage | Added source-only assertions for RLS, initial client-role revokes, authenticated CRUD grants, the update-column allowlist, and all four owner-scoped policies. No SQL source defect was found. |
| Focused tests | `npm run test -- src/features/nutrition/meal-plan-table-migration-contract.test.ts` passed 2/2. No database was contacted. |
| `npm run verify:release` | Passed lint, typecheck, 577 tests across 115 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using CI's synthetic loopback Supabase values. Live Supabase, Auth, and external-provider stages were skipped. |
| GitHub CI | Run [52915920687](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52915920687) passed `npm ci` and `npm run verify:release` on commit `c8bf319`. |
| Scope and remaining gate | No hosted service or production data was contacted. Effective grants and live owner isolation remain unverified until a disposable local Supabase/Auth stack is available. |

## 2026-12-31 Public responsive and offline browser recheck

| Check | Result |
| --- | --- |
| Starting checkout | Continued on `main` at `86c12e0e1c7096a6dfa7ec66a6fb9a59066a08a1`, matching `origin/main`; `.serena/` was absent and untouched. |
| Responsive browser | `tests/e2e/responsive-local.mjs` passed 72 public viewport/theme/route combinations on the local production build, with no horizontal overflow or browser runtime errors. The check used existing Chromium and Playwright and no account. |
| PWA offline browser | `tests/e2e/pwa-offline-local.mjs` passed offline navigation fallback, API/manifest network bypass, static-only cache contents, and online recovery. The script started and stopped its loopback server. |
| Scope and remaining gate | No hosted service, production data, or account was used. Authenticated journeys and workout-race integration remain blocked until an already available disposable local Supabase/Auth stack is present. |

## 2026-12-31 js-yaml dependency security update

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `ce83b8ce29c08f59ba08addf6f8771a635b46a0f`; `.serena/` was absent and untouched. |
| Finding and change | Full `npm audit` identified a high-severity uncontrolled-resource-consumption advisory for dev-only `js-yaml` 4.3.2, transitive through `@eslint/eslintrc`. Updated only the lockfile resolution to 4.3.3; `package.json` is unchanged. |
| Dependency audit | `npm audit --no-fund` passed with 0 vulnerabilities. `npm explain js-yaml` confirmed 4.3.3 is resolved. |
| `npm run verify:release` | Passed lint, typecheck, 575 tests across 114 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using CI's synthetic loopback Supabase values. Live Supabase, Auth, and external-provider stages were skipped. |
| GitHub CI | Run [52915000996](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52915000996) passed `npm ci` and `npm run verify:release` on commit `f87ed6a`. |
| Scope and remaining gate | No app source or production dependency changed. No database or hosted service was contacted; disposable local Supabase/Auth integration remains unavailable. |

## 2026-12-31 Profile and goal-history access contract

| Check | Result |
| --- | --- |
| Starting checkout | Continued on `main` at `397715d6cffc5670723f762d3db0718062f13e55`, matching `origin/main`; the only pending source change was this focused contract test. `.serena/` was absent and untouched. |
| Contract coverage | Added source-only assertions for final profile read-only grants, RLS on body measurements, goals, and daily targets, authenticated select grants, and owner-scoped policies. No SQL source defect was found. |
| Focused tests | `npm run test -- src/features/profile/profile-data-migration-contract.test.ts` passed 2/2. No database was contacted. |
| `npm run verify:release` | Passed lint, typecheck, 575 tests across 114 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using CI's synthetic loopback Supabase values. Live Supabase, Auth, and external-provider stages were skipped. |
| GitHub CI | Run [52914286352](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52914286352) passed `npm ci` and `npm run verify:release` on commit `d02602f`. |
| Scope and remaining gate | No hosted service or production data was contacted. The disposable local Supabase/Auth stack remains unavailable (`supabase` and `psql` absent, no Docker containers, loopback port 54321 refused the connection); effective grants and live owner isolation remain unverified. |

## 2026-12-31 Food logging migration access contract

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `3dcdb406da252dd43dc841b057ca0898dfdfc0e1`, matching `origin/main`; `.serena/` was absent and untouched. |
| Contract coverage | Added assertions for RLS and authenticated-only CRUD grants on `food_items` and `food_logs`, all four owner-scoped policies, and same-owner custom-food references. No SQL source defect was found. |
| Focused tests | `npm run test -- src/features/nutrition/food-logging-migration-contract.test.ts` passed 3/3. No database was contacted. |
| `npm run verify:release` | Passed lint, typecheck, 573 tests across 113 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with CI's synthetic loopback Supabase values. |
| GitHub CI | Run [52913638205](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52913638205) passed `npm ci` and `npm run verify:release` on commit `397715d`. |
| Scope and remaining gate | No hosted Supabase, production data, or provider was used. Live RLS behavior and effective grants remain unverified because the disposable local Supabase/Auth stack is unavailable. |

## 2026-12-31 Exercise catalog read-only grant contract

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `d20d7955d0923da84c788df30158fbff67a28643`, matching `origin/main`; `.serena/` was absent and untouched. |
| Contract coverage | Added assertions for exercise-catalog RLS, revoke of anonymous/public grants, authenticated select, and absence of write grants. No SQL source change was made. |
| Focused tests | `npm run test -- src/features/workouts/exercise-catalog-migration-contract.test.ts` passed 1/1. No database was contacted. |
| `npm run verify:release` | Passed lint, typecheck, 570 tests across 112 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with CI's synthetic loopback Supabase values. |
| GitHub CI | Run [52913079035](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52913079035) passed `npm ci` and `npm run verify:release` on commit `3dcdb40`. |
| Scope and remaining gate | No hosted Supabase or production data was used. Effective grants and authenticated catalog access remain unverified until the disposable local Supabase/Auth stack is available. |

## 2026-12-31 Public table RLS inventory

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `571460c52432a5b9571fb5c9aeb2bf5ed02ce682`, matching `origin/main`; `.serena/` was absent and untouched. |
| Contract coverage | Added an offline inventory that finds all 18 public tables created in repository migrations and requires each to enable RLS and define at least one policy. No SQL source defect was found. |
| Focused tests | `npm run test -- src/lib/supabase/public-table-rls-inventory.test.ts` passed 2/2. No database was contacted. |
| `npm run verify:release` | Passed lint, typecheck, 573 tests across 113 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with CI's synthetic loopback Supabase values. Live Supabase, Auth, and external-provider stages were skipped. |
| GitHub CI | Run [52912253338](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52912253338) passed `npm ci` and `npm run verify:release` on commit `d20d795`. |
| Scope and remaining gate | No database was contacted. Effective policies, grants, and authenticated RLS behavior remain unverified without the disposable local database/Auth stack. |


## 2026-12-31 Saved meal migration contract

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `2cb81a9ce754f9c78a8edbe5add8e5cc8aed73b0`, matching `origin/main`; `.serena/` was absent and untouched. |
| Contract coverage | Added migration assertions for authenticated owner policies, no update grant, bounded recipe fields and JSON ingredient arrays, and alignment with the app's 100-ingredient limit. No SQL source defect was found. |
| Focused tests | `npm run test -- src/features/nutrition/saved-meal-migration-contract.test.ts` passed 2/2. No database was contacted. |
| `npm run verify:release` | Passed lint, typecheck, 567 tests across 110 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with CI's synthetic loopback Supabase values. |
| GitHub CI | Run [52911759023](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52911759023) passed `npm ci` and `npm run verify:release` on commit `571460c`. |
| Scope and remaining gate | No hosted Supabase, production data, or external provider was used. `supabase` and `psql` are unavailable, Docker reports no running containers, and `127.0.0.1:54321` refuses connections; live RLS/Auth behavior remains blocked. |

## 2026-12-31 Food favorites migration contract

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `c4a3c8c5e8ac5445f0ad8112f34ae828a2682683`, matching `origin/main`; `.serena/` was absent and untouched. |
| Contract coverage | Added migration assertions for owner RLS and table grants, custom-food composite ownership, bounded portions, and the final provider allowlist after local-food support. No SQL source defect was found. |
| Focused tests | `npm run test -- src/features/nutrition/favorite-food-migration-contract.test.ts` passed 3/3. No database was contacted. |
| `npm run verify:release` | Passed lint, typecheck, 565 tests across 109 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with CI's synthetic loopback Supabase values. |
| GitHub CI | Run [52911207446](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52911207446) passed `npm ci` and `npm run verify:release` on commit `2cb81a9`. |
| Scope and remaining gate | No hosted Supabase, production data, or external provider was used. `supabase` and `psql` are unavailable, Docker reports no running containers, and `127.0.0.1:54321` refuses connections; live RLS behavior remains blocked. |


## 2026-12-31 Auth signup trigger security contract

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `d4b3ec730197356b41c542d5bb581a9533884a08`, matching `origin/main`; `.serena/` was absent and untouched. |
| Contract coverage | Added checks that the signup trigger function is `SECURITY DEFINER` with an empty `search_path`, inserts only the new Auth user's profile ID, and remains bound to the `auth.users` insert trigger. Existing grant migration remains a separate revoke-only migration. No SQL source change was made. |
| Focused tests | `npm run test -- src/features/auth/trigger-function-grants.test.ts` passed 2/2. No database was contacted. |
| `npm run verify:release` | Passed lint, typecheck, 562 tests across 108 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with CI's synthetic loopback Supabase values. |
| GitHub CI | Run [52910707111](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52910707111) passed `npm ci` and `npm run verify:release` on commit `c4a3c8c`. |
| Scope and remaining gate | No hosted Supabase, production data, or external provider was used. `supabase` and `psql` are unavailable, Docker reports no running containers, and `127.0.0.1:54321` refuses connections; live Auth/migration integration remains blocked. |

## 2026-12-31 Workout routine RPC execute grants

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `94fd02a199a62b8da759a4cdddf9078f487cf729`, matching `origin/main`; `.serena/` was absent and untouched. |
| Contract coverage | Added assertions for authenticated execute grants on workout routine save/start and scheduled-workout start. The schedule wrapper must revoke from `PUBLIC`, `anon`, and `authenticated` before granting only `authenticated`; the private implementation stays unavailable to those app roles. No SQL source defect was found. |
| Focused tests | `npm run test -- src/features/workouts/routine-migration-contract.test.ts src/features/workouts/schedule-migration-contract.test.ts` passed 8/8. No database was contacted. |
| `npm run verify:release` | Passed lint, typecheck, 561 tests across 108 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with CI's synthetic loopback Supabase values. |
| GitHub CI | Run [52910199871](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52910199871) passed `npm ci` and `npm run verify:release` on commit `d4b3ec7`. |
| Scope and remaining gate | No hosted Supabase, production data, or external provider was used. `supabase` and `psql` are unavailable, Docker reports no running containers, and `127.0.0.1:54321` refuses connections; live migration/Auth behavior remains blocked. |

## 2026-12-31 Account deletion RPC execution contract

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `e815ea756b74412c8c61b673dc6c66b566748c66`, matching `origin/main`; `.serena/` was absent and untouched. |
| Contract coverage | Added assertions that the request, cancellation, and purge routines use `SECURITY DEFINER` with an empty `search_path`; purge revokes execute from `PUBLIC`, `anon`, and `authenticated` before granting only `service_role`. Existing checks retain caller scoping, service-role enforcement, 50-row skip-locked batch, and deletion order. No SQL source defect was found. |
| Focused tests | `npm run test -- src/features/account/account-deletion-migration-contract.test.ts` passed 3/3. No database was contacted. |
| `npm run verify:release` | Passed lint, typecheck, 561 tests across 108 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with CI's synthetic loopback Supabase values. |
| GitHub CI | Run [52909640081](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52909640081) passed `npm ci` and `npm run verify:release` on commit `94fd02a`. |
| Scope and remaining gate | No hosted Supabase, production data, or external provider was used. `supabase` and `psql` are unavailable, Docker reports no running containers, and `127.0.0.1:54321` refuses connections, so live migration/Auth checks remain blocked. Hosted schema reconciliation still needs protected backup/restore. |

## 2026-12-31 Durable AI quota access contract

| Check | Result |
| --- | --- |
| Starting checkout | Clean main at 9f38d3d243ddcd838c5f0f2d32fe412d38eb22a0; fetched origin/main matched. Work was isolated on codex/ai-quota-rpc-contract. .serena/ was absent. |
| Contract coverage | Added migration-source assertions for private RLS tables, bounded settings, auth.uid() identity, definer/search-path, atomic per-user upsert, and the authenticated-only public wrapper. No SQL defect was found. |
| Focused tests | AI quota runtime and migration-contract suites passed 8/8. No database was contacted. |
| npm run verify:release | Passed lint, typecheck, 561 tests across 108 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks using CI's synthetic loopback Supabase values. |
| Scope and remaining gate | No hosted Supabase, production data, or external provider was used. Effective hosted grants, quota behavior, and authenticated AI use remain unverified; the disposable local database/Auth stack is unavailable. |

## 2026-12-31 Meal-plan RPC access contracts

| Check | Result |
| --- | --- |
| Starting checkout | Clean main at 16448349e74e919fb55e448ec3bb21dd24eeca6b; fetched origin/main matched. Work was isolated on codex/meal-plan-rpc-contracts. .serena/ was absent. |
| Contract coverage | Day copy, week copy, and meal-plan conversion tests assert auth.uid(), owner scoping, invoker mode, empty search_path, and authenticated-only execute grants. |
| Focused tests | Meal-plan copy and conversion suites passed 14/14. No database was contacted. |
| npm run verify:release | Passed lint, typecheck, 558 tests across 107 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with the CI's synthetic loopback Supabase settings. |
| GitHub CI | Run [52908274293](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52908274293) passed npm ci and npm run verify:release on commit 3a36b4c. |
| Scope and remaining gate | No live Supabase or provider was used. Effective hosted grants and authenticated copy/convert behavior remain unverified; the local CLI/Auth stack is unavailable. |

## 2026-12-31 Intelligence cancellation before quota and reply

| Check | Result |
| --- | --- |
| Starting checkout | Clean main at 65f17f82c11bd54be70aa72653d06a5b53b61085; fetched origin/main matched. Work was isolated on codex/intelligence-abort-before-quota. .serena/ was absent. |
| Finding and change | Intelligence now checks request.signal before auth and after auth, body parsing, Supabase client creation, quota consumption, and errors. Disconnects observed before reply generation stop context/provider work and return 499. |
| Focused tests | Intelligence route, service, and OpenAI client suites passed 19/19. New mocked cases cover an already-aborted request and abort during quota; no provider was called. |
| npm run verify:release | Passed lint, typecheck, 558 tests across 107 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with CI's synthetic loopback Supabase values. |
| GitHub CI | Run [52907565497](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52907565497) passed npm ci and npm run verify:release on commit 3a3dea5. |
| Limit and remaining gate | An abort during the quota RPC can still spend one attempt; no refund is safe without a transactional contract. Live Supabase, authenticated browser, and provider checks were skipped. Local migration/Auth integration remains blocked by the unavailable CLI/database. |

## 2026-12-31 Private API error responses

| Check | Result |
| --- | --- |
| Starting checkout | Clean main at d8b4d35b4c7250bdb0fcff8acee867acf647f3c4; fetched origin/main matched. Work was isolated on codex/private-api-error-no-store. .serena/ was absent. |
| Finding and change | The authenticated nutrition and AI routes only set private, no-store on successful responses. Next.js now sets that policy on every /api/:path* response. |
| HTTP assertion | The production HTTP smoke script now checks the cache-control header for every API response in its list, including 401 and 405 cases. |
| npm run verify:release | Passed lint, typecheck, 556 tests across 107 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with the CI's synthetic loopback Supabase settings. |
| GitHub CI | Run [52905890779](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52905890779) passed npm ci and npm run verify:release on commit ca86a16. |
| Report-only GitHub CI correction | Run [52906331884](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52906331884) completed successfully on report-only commit 2d1ed9a6d646f4e721accf1c17a0e41c4051e068 at 2026-12-31 05:09:26 UTC. |
| Scope and remaining gate | No hosted Supabase, production data, authenticated session, or external provider was used. The callback review found no source issue; actual session exchange still requires local Auth. The latest recorded local check found the Supabase CLI and psql unavailable, no Docker containers, and port 54321 closed, so migration/Auth integration remains blocked. |

## 2026-12-31 Profile save rejection recovery

| Check | Result |
| --- | --- |
| Starting checkout | Clean main at 86943c5b98294fa60b60abdcc11eec2f429b07ff; fetched origin/main matched. Work was isolated on codex/profile-action-rejection-feedback. .serena/ was absent. |
| Finding | A rejected saveProfileAndGoals Server Action escaped the Profile Wizard's pending transition. The new profile-specific wrapper returns neutral retry feedback so the transition can settle; the existing server result and validation behavior remain intact. |
| Focused tests | npx vitest run src/features/profile/action-safety.test.ts src/features/profile/components/profile-wizard.test.ts src/features/profile/actions.test.ts passed 7/7. |
| npm run verify:release | The first attempt stopped at build because Supabase build variables were unset. The rerun with the CI's synthetic loopback URL and placeholder key passed lint, typecheck, 556 tests across 107 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks. |
| GitHub CI | Run [52904773223](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52904773223) passed npm ci and npm run verify:release on commit 0fb4a8d. |
| Local PWA browser | The existing PWA offline script passed with preinstalled Playwright and Chromium against a local production server and synthetic loopback Supabase settings. Offline navigation fallback, API/manifest bypass, static-only cache, and online recovery passed. No account or provider was used. |
| Other review | Existing Auth callback tests cover unsafe paths, exchange errors, and same-origin normalization. Login, registration, password recovery, and reset forms already catch rejected browser Auth requests and map them to generic feedback. The durable AI quota migration's SQL security and per-user serialization were reviewed without finding a source defect. Neither review contacted a database or provider. |
| Scope and remaining gate | No live Supabase, production data, or external provider was used. The latest local check found the Supabase CLI and psql unavailable, no Docker containers, and port 54321 closed, so migration/Auth integration remains blocked. |

## 2026-12-31 Progress check-in rejection feedback

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `c652f4451f7589af6e30c651bc9eb67d4968347b`; fetched `origin/main` matched. Work was isolated on `codex/checkin-action-rejection-feedback`. `.serena/` was absent. |
| Finding | A rejected check-in save/delete Server Action bypassed the handler's `isPending` reset and error feedback. Both handlers now use a safe-result wrapper matching the existing Nutrition and Workouts pattern. |
| Focused tests | `npm run test -- src/features/progress/checkin-action-safety.test.ts src/features/progress/checkin-actions.test.ts` passed 11/11, including rejected-request feedback and wrapper wiring for save/delete. |
| `npm run verify:release` | Passed lint, typecheck, 553 tests across 106 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks. Used CI's synthetic loopback Supabase placeholders. |
| Additional source review | Account export owner scoping, no-store headers, row/byte limits, and formula escaping are present and covered by existing tests. Account deletion source remains fail-closed, service-role-only, bearer-guarded, and bounded to 50 due accounts per run. No defect was found in either review. |
| Scope | No live Supabase, production data, hosted scheduler, or external provider was used. Authenticated RPC/browser behavior remains unverified. |

## 2026-12-31 AI request cancellation and export review

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `f162d18455f9a5949a44f6671384a2c0bb71b216`; fetched `origin/main` matched. Work was isolated on `codex/abort-ai-on-disconnect`. `.serena/` was absent. |
| Account export review | No change made. The loader uses the authenticated owner ID, the route returns private no-store responses, size limits are enforced, and CSV formula escaping is covered by existing tests. |
| Focused cancellation tests | `npm run test -- src/app/api/intelligence/route.test.ts src/services/ai/intelligence.test.ts src/services/ai/openai.test.ts` passed 17/17. The regression uses a mocked fetch to observe caller abort propagation; no external AI request was made. |
| `npm run verify:release` | Passed lint, typecheck, 550 tests across 105 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks. Used CI's synthetic loopback Supabase placeholders. |
| GitHub CI | Run [52902489621](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52902489621) passed `npm ci` and `npm run verify:release` on commit `c652f44`. |
| Scope | Live AI/provider and Supabase checks were skipped. No hosted service or production data was contacted. |

## 2026-12-31 provider-warning key fix

| Check | Result |
| --- | --- |
| Starting checkout | Clean `main` at `755d8a48924ea368c5366ba1e7a93ced9a1e6831`; fetched `origin/main` matched. Work was isolated on `codex/provider-warning-keys`. `.serena/` was absent. |
| Focused regression | `npm run test -- src/features/nutrition/provider-warnings.test.ts src/features/nutrition/components/nutrition-layout.test.ts` passed 19/19. Identical error text from both providers remains separate by provider, and empty messages are omitted. |
| `npm run verify:release` | Passed lint, typecheck, 549 tests across 105 files, Next.js 16.5.3 production build, 4/4 disposable-runner guards, and 25/25 HTTP checks. Used only the CI's synthetic loopback Supabase placeholders. |
| GitHub CI | Run [52900596230](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52900596230) passed `npm ci` and `npm run verify:release` on commit `8be9635`. |
| Request-time routes | The release build passed with authenticated pages listed as partial prerenders with dynamic streamed content. The request-time boundary contract was included in the test suite; no signed-in browser request was made. |
| Disposable Auth blocker | `supabase` and `psql` are unavailable, Docker has no running containers, and `127.0.0.1:54321` returns `ECONNREFUSED`. No migration was applied and no hosted project was contacted. |
| Scope | Live Supabase, authenticated browser, and external provider checks were skipped. No hosted service was contacted and no dependency files changed. |
| Hourly automation | The selected Cloud environment is running from the latest published configuration. Schedule controls are unavailable, so automation attachment, enabled state, and timing were not verified or changed. |

## 2026-12-31 local Auth gate and rest-timer storage contract

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `97c4301` fast-forwarded to GitHub `main` at `9ca8596`. The selected Cloud environment's source configuration matches the latest published configuration. `.serena/` is absent. |
| Rest-timer store | Focused suite passed 3/3, including persistence across store-module reinitialization. This is not an authenticated browser refresh result. |
| `npm run verify:release` | Passed lint, typecheck, 546 tests across 104 files, production build, 4/4 disposable-runner guards, and 25/25 HTTP checks. Live Supabase, authenticated browser, and external-provider checks were skipped. |
| Account usage and readiness automation | No usage or schedule-control endpoint is available in the current toolset or Codex CLI. Usage could not be checked; the automation was left paused and unchanged because its Cloud environment binding was not verifiable. |
| Synthetic Auth environment | Blocked: `supabase` and `psql` are unavailable, Docker lists no containers, and `127.0.0.1:54321` refuses connections. No migration or hosted project was used. |

## 2026-12-30 stale meal plan edit protection

| Check | Result |
| --- | --- |
| Regression | Three new checks reproduced missing original-value filters, generic feedback on a zero-row update, and acceptance of an edit without original values. All three passed after the fix. |
| Focused tests | All 20 meal plan action, copy and data tests passed. The edit checks cover owner scoping, original date, meal and servings, refresh guidance, and missing original values. |
| Prior local release gate | At `5b586e9` (parent `b8f732e`), passed lint, typecheck, 542 tests across 103 files, production build, 4/4 disposable-runner guards, and 25/25 HTTP checks with synthetic loopback settings. This does not verify the patch on current `main`. |
| Current-main PR gate | PR #1 at `8fab257` (CI run #86) passed lint, typecheck, 545 tests across 104 files, production build, all 4 disposable-runner guards, and production HTTP smoke. |
| Scope | The disposable Auth endpoint was unreachable. The authenticated two-tab flow and live database concurrency remain unverified. |

## 2026-12-30 profile/check-in RPC access contract

| Check | Result |
| --- | --- |
| Focused migration contract | Passed 1/1 for `save_profile_and_goals`, `create_body_progress_checkin`, `update_body_progress_checkin`, and `delete_body_progress_checkin`. Checks definer/search-path settings, `auth.uid()` identity, null-auth rejection, and `PUBLIC`/`anon` revoke plus `authenticated` execute grant. |
| `npm run verify:release` | Passed lint, typecheck, 542 tests across 104 files, production build, 4/4 disposable-runner guards, and 25/25 HTTP checks. Live Supabase, authenticated browser, and provider checks were skipped. |
| Hosted grants | Not checked. The contract covers repository SQL; no hosted project was contacted. |

## 2026-12-30 workout race final-state contract

| Check | Result |
| --- | --- |
| Focused migration contract | Passed 14/14. The added assertion contract covers one winning completion per race and final workout/set state after concurrent update and delete cases. |
| `npm run verify:release` | Passed lint, typecheck, 541 tests across 103 files, production build, 4/4 disposable-runner guards, and 25/25 HTTP checks. Live Supabase, authenticated browser, and provider checks were skipped. |
| Disposable race execution | Blocked. Supabase CLI and `psql` are unavailable, Docker lists no containers, and local `127.0.0.1:54321` refuses connections. No migration was applied or hosted project contacted. |

## 2026-12-30 local public browser and release checks

| Check | Result |
| --- | --- |
| Browser runner | Both local Playwright scripts passed `node --check`. They now accept `ATHLEAT_CHROMIUM_EXECUTABLE` for an existing system browser. Used the existing Playwright runtime and `/usr/bin/chromium`; no tools were installed. |
| PWA offline check | Passed public offline navigation, API and manifest network-error bypass, static-only cache contents, and online recovery. The script used a loopback Next server and synthetic Supabase placeholders. |
| Public responsive check | Passed 72 combinations across 8 widths (320, 360, 390, 430, 768, 1024, 1280, 1440), 3 themes, and 3 public routes. It reported no horizontal overflow or page errors. No account was used. |
| `npm run verify:release` | Passed lint, typecheck, 540 tests across 103 files, production build, 4/4 disposable-runner guards, and 25/25 HTTP checks. Live Supabase and authenticated browser/provider checks were skipped. |
| Production dependency audit | `npm audit --omit=dev --no-fund` passed on `main` at `ae8a2872c5ed11b1577cfacf9bddfab35f8cc73f`, reporting zero vulnerabilities. `package.json` and `package-lock.json` were unchanged. |
| GitHub Actions | Run [52678981569](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52678981569) on commit `df1754aa21650fae2dae21268b1cab8f77908f69` passed `npm ci` and `npm run verify:release`. |
| Local race integration | Blocked: Supabase CLI and `psql` are unavailable, Docker lists no containers, and `127.0.0.1:54321` refuses connections. The migration was not applied and hosted Supabase was not contacted. |

## 2026-12-30 workout completion race coverage

| Check | Result |
| --- | --- |
| Disposable race cases | Added concurrent workout-set update and delete against workout completion, each with two simultaneous finish requests and final-state assertions. These cases require the guarded local two-user integration runner. |
| Focused contract test | 13/13 passed. Confirms the migration guard and the presence of both concurrency scenarios in the disposable integration script. |
| Syntax and release checks | `node --check tests/integration/supabase-phase03.mjs` passed. `npm run verify:release` passed lint, typecheck, 540 tests across 103 files, build, 4/4 disposable-runner guards, and 25/25 HTTP checks. |
| Live database execution | Not run. The Supabase CLI and `psql` are unavailable, Docker has no containers, and local port `54321` is closed. The migration remains unapplied; no hosted Supabase was contacted. |

## 2026-12-30 current-main CI result

| Check | Result |
| --- | --- |
| Commit | `main` at `36d768a9f85bf72ad142c3ff878bab1b38ea955f`. |
| GitHub Actions | [Run 52667543503](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52667543503), run 78, completed successfully. The `Release verification` job passed `npm ci` and `npm run verify:release`. |
| Local release gate | Most recent published Cloud run passed lint, typecheck, 539 tests across 103 files, build, 4/4 disposable-runner guards, and 25/25 HTTP checks. Production dependency audit reported zero vulnerabilities. |
| Live race test | Still blocked because the Supabase CLI and `psql` are unavailable, Docker has no containers, and local port `54321` is closed. No hosted project was contacted. |

## 2026-12-30 GitHub CI confirmation

| Check | Result |
| --- | --- |
| Commit | `main` at `b9de2f1164031aebe584191cb603829e37c43fcf`. |
| GitHub Actions | [Run 52665073012](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52665073012) completed successfully on this commit. The `Release verification` job passed `npm ci` and `npm run verify:release`. |
| Remaining gate | The local disposable Supabase race test remains blocked because the CLI and `psql` are absent, no Docker containers are running, and port `54321` is closed. No hosted project was contacted. |

## 2026-12-30 production dependency audit

| Check | Result |
| --- | --- |
| `npm audit --omit=dev --cache /tmp/athleat-npm --no-fund` | Passed. The locked production dependency graph has zero reported vulnerabilities. |
| Repository changes | `package.json` and `package-lock.json` are unchanged. The checkout remains on `main` at `f9f4b39`. |
| Pending integration | No disposable database is available, so the workout race migration remains unapplied and its two-user concurrency check is still blocked. No hosted Supabase access occurred. |

## 2026-12-30 published Cloud release check

| Check | Result |
| --- | --- |
| Published environment | Environment status reports the ATHLEAT source configuration matches the latest published version. Repository `github-1484295508` is configured at `main`. The checkout was clean at `9f780d5ae8a3c718fb956211817b89a877c97439`. |
| `npm run verify:release` | Passed lint, typecheck, 539 tests across 103 files, production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Used the CI's synthetic loopback Supabase variables. |
| Live integration | Skipped by the non-live command. The Supabase CLI and `psql` are unavailable, Docker has no containers, and `127.0.0.1:54321` refused connections. The race migration was not applied; no tools were installed and hosted Supabase was not contacted. |
| Scope | No code or database changes were made during this check. `.serena/` was absent. |

# 2026-12-30 GitHub main release verification

| Check | Result |
| --- | --- |
| Repository | Clean checkout `work` at `3671662` was verified against the authorized ATHLEAT GitHub origin. Fetched `main` at `b8f732e736c230bfa5e0312657830d7067a1d58e`, then fast-forwarded a clean local `main` to it. `.serena/` was absent and untouched. |
| `npm run verify:release` | Passed lint, typecheck, 539 tests across 103 files, production build, 4/4 disposable-runner guards, and 25/25 production HTTP checks. Used the CI's synthetic loopback Supabase variables. An initial run without those variables stopped at build configuration; the rerun with the CI fixtures passed. |
| Workout migration contract | Passed 12/12 focused tests. Added an assertion that the base workout migration attaches `keep_completed_workout_recorded()` to workout-set updates and deletes. The latest migration replaces that attached function. |
| Local Supabase execution | Blocked. The Supabase CLI was not installed, Docker listed no containers, and `127.0.0.1:54321` refused connections. Did not install tools, apply the migration, or contact hosted Supabase. The two-user concurrency integration was skipped. |
| Next release gate | Apply `20261230110000_protect_completed_workout_set_races.sql` and run concurrent set save/delete against workout completion on an available disposable local Supabase database. Protected backup/restore still gates hosted schema reconciliation. |

## 2026-12-30 workout completion race and Cloud handoff

| Check | Result |
| --- | --- |
| Focused migration contract | 12/12 passed. Confirms parent workout row locking, active-state rejection, cascade-trigger bypass, and immutable set ownership/exercise linkage in migration `20261230110000_protect_completed_workout_set_races.sql`. |
| `npm run verify:release` | Passed lint, typecheck, 539 tests across 103 files, production build, 4/4 disposable-runner guards, and 25/25 HTTP smoke checks. |
| Database concurrency | Not run. Supabase CLI is unavailable and the new migration was not applied; live Supabase was explicitly skipped by the release command. |
| Cloud handoff | Saved ATHLEAT environment is marked runnable on GitHub `main`, synchronized at `74e1e21`. Two Cloud CLI starts returned gRPC errors with unknown outcomes; no session ID or running status was confirmed. |
| Scope | No hosted database, production rows, credentials, deployment, firewall, or `.serena/` content was changed. Authenticated browser and provider checks remain separate gates. |

## 2026-12-30 workout discard status check

| Check | Result |
| --- | --- |
| Regression | Four new cases failed against the previous delete action. The fix requires the workout status and matches it together with the workout ID and owner in the delete query. A zero-row result asks the user to refresh. |
| Focused tests | All 26 workout action tests passed, including active discard, completed history deletion, stale discard, and missing status. |
| `npm run verify:release` | Passed lint, typecheck, 538 tests across 103 files, the production build, 4/4 disposable-runner guards, and 25/25 HTTP smoke checks with synthetic loopback Supabase settings. |
| Scope | The disposable Auth endpoint was unreachable. The signed-in two-tab flow and live database deletion remain unverified. |

## 2026-12-30 meal plan removal confirmation

| Check | Result |
| --- | --- |
| Regression | Before the fix, a delete that matched no rows returned success. The action now checks for the deleted plan ID and returns refresh guidance when the plan is unavailable. |
| Focused tests | All three passed, covering an owner-scoped deletion, a zero-row deletion, and a database error. Only a confirmed deletion revalidates the nutrition, calendar, and dashboard pages. |
| `npm run verify:release` | Passed lint, typecheck, 534 tests across 103 files, the production build, 4/4 disposable-runner guards, and 25/25 HTTP smoke checks with synthetic loopback Supabase settings. |
| Scope | The disposable Auth endpoint was unreachable from this session. Live database behavior and the authenticated two-tab flow remain unverified. |

## 2026-12-30 workout set deletion version check

| Check | Result |
| --- | --- |
| Regression | Three focused checks failed before the fix. After it, the delete query matched the owner, set ID, and displayed `updated_at`. A stale version returned refresh feedback, and requests missing a version were rejected before deletion. |
| Focused tests | All 25 workout action and set form tests passed, including the completed-workout guard. |
| `npm run verify:release` | Passed lint, typecheck, 531 tests across 102 files, the production build, 4/4 disposable-runner guards, and 25/25 HTTP smoke checks with synthetic loopback Supabase settings. |
| Scope | The Supabase Auth endpoint timed out from the test session. The authenticated two-tab flow and live database deletion were not exercised. |

## 2026-12-30 recovery callback origin fix

| Check | Result |
| --- | --- |
| Production regression | The new no-code callback check failed against the previous production build because its redirect used `localhost` on a `127.0.0.1` request. The rebuilt app kept the request origin and returned `/login?error=callback`. |
| Password recovery HTTP | Signed-out users could load the reset request form, direct navigation to the new-password form redirected to login with the expected return path, and the callback error page displayed instructions to request a new link. |
| Focused tests | All 19 callback and route-policy tests passed. The mocked successful exchange preserved query encoding and returned a relative destination after normalizing the path. |
| `npm run verify:release` | Passed lint, typecheck, 529 tests across 102 files, production build, 4/4 disposable-runner guards, and 25/25 HTTP smoke checks with synthetic loopback Supabase settings. |
| Scope | The disposable Auth port was unreachable from the test session. Reset email delivery, a live code exchange, and the authenticated password update remain unverified. |

## 2026-12-30 PWA offline navigation fix

| Check | Result |
| --- | --- |
| Worker regression | The three direct navigation checks failed before the fix. All six worker tests passed after it, including direct requests to `/api`, the account export URL with a query, and the manifest. |
| Loopback production Chromium | With the worker controlling a fresh session, offline Nutrition displayed the fallback. A direct export URL and a manifest URL with a cache-busting query returned Chromium's disconnected-network error. Only `/offline.html` was cached, and sign-in loaded after connectivity returned. |
| `npm run verify:release` | Passed lint, typecheck, 528 tests across 102 files, production build, 4/4 disposable-runner guards, and 21/21 HTTP smoke checks with synthetic loopback Supabase configuration. The updated browser script also passed focused lint. |
| Scope | The browser check was signed out. Live Supabase, providers, and authenticated browser journeys remain separate release checks. |

## 2026-12-30 local host-browser recovery check

| Check | Result |
| --- | --- |
| Local Supabase Auth health | The actual host browser loaded GoTrue v2.199.0 health JSON from `127.0.0.1:54321/auth/v1/health`. This confirms Auth gateway reachability only, not database or authenticated app behavior. |
| Local ATHLEAT routes | Fresh tabs at `/login` and `/manifest.webmanifest` on port 3528 showed the ATHLEAT offline fallback. The authenticated browser suite could not start. |
| Docker access | `docker ps` returned permission denied for the Docker Desktop engine from this session. No containers or app server were changed. |
| User session and data | The existing user-owned Nutrition tab was not inspected or changed. Temporary read-only probe tabs were closed; no credentials, hosted project, or production data were used. |
| Usage | At the check, 7% of the five-hour window and 41% of the weekly window were used; ordinary usage was allowed and no paid credits were available. |

# 2026-12-30 completed workout history integrity

| Check | Result |
| --- | --- |
| Action guard | `saveWorkoutSet` and `deleteWorkoutSet` reject changes unless the owned workout is active. |
| Database guard | Migration `20261230100000_restrict_completed_workout_set_changes` restricts update/delete policies to sets on an owned `in_progress` workout. |
| Focused tests | Workout action and migration-contract tests passed as part of the release gate. |
| `npm run verify:release -- --live` | Passed lint, typecheck, 525 tests across 102 files, production build, 4/4 disposable-runner guards, 21/21 HTTP smoke checks, and two-user local Supabase integration, including completed workout history update/delete rejection. |
| Hosted signup helper ACL | Read-only catalog checks confirmed `anon` and `authenticated` cannot execute `public.handle_new_user()` and the `on_auth_user_created` signup trigger remains attached. The approved ACL change was already present; no hosted SQL mutation was executed. |
| Hosted security/schema review | Supabase reports leaked-password protection disabled and four authenticated `SECURITY DEFINER` RPCs. All four live definitions check `auth.uid()`, set an empty `search_path`, and grant execution only to `authenticated` and `postgres`; they are required by app workflows. The hosted migration ledger is empty while 11 public tables exist with RLS enabled. No hosted DDL or Auth setting changed. |
| Fresh authenticated browser rerun | Blocked before browser startup: all 12 local disposable containers started, but host-mapped API requests to IPv4 and IPv6 loopback could not connect on port 54321. The stack was stopped again with volumes preserved. The firewall rule was left unchanged; the hosted project was not used. |
| Scope | Migration was applied and recorded only in the disposable local Supabase stack. All 12 test containers were stopped with volumes preserved. Hosted user rows and browser-visible authenticated flows were not tested or changed. |

## 2026-12-30 hosted workout history rehearsal checklist

| Check | Result |
| --- | --- |
| Release inventory | The former checklist stopped at migration 27. The 28th migration is `20261230100000_restrict_completed_workout_set_changes.sql` and changes the authenticated update and delete policies on `workout_sets`. |
| Protected staging acceptance | The checklist now requires edits and deletions to succeed for a synthetic account's active sets and requires completed sets to retain their saved values after both mutation attempts. The existing local integration covers active updates and completed mutation rejection. Active deletion and the protected staging rehearsal are pending checks. |

## 2026-12-30 ATHLEAT favicon cache refresh

| Check | Result |
| --- | --- |
| Source icon | `src/app/favicon.ico` and the 192/512 PNGs contain ATHLEAT's pulse icon; the web manifest also names ATHLEAT assets. |
| Login HTML | Production smoke asserts the login page references `/athleat-icon-192.png?v=2`, which invalidates the previously cached tab icon URL. |
| `npm run verify:release` | Passed lint, typecheck, 522 tests across 102 files, production build, 4/4 disposable-runner guards, and 21/21 production HTTP smoke checks. |
| Browser | The favicon was verified in production HTTP output, but not visually in the user's browser; no local dev server was listening during this check. |

## 2026-12-30 local nutrition save and Philippine banana fallback

| Check | Result |
| --- | --- |
| Meal save and refresh | In the isolated local authenticated browser, saving rice into Dinner first showed the success message, then refreshed the meal history and daily totals without a full reload. The existing server action already invalidates nutrition and dependent summary paths. |
| Rate-limit case | Before the catalog update, `banana` was absent from local references and the app displayed Open Food Facts' rate-limit response. No live provider request was made after the update. |
| Local catalog | Added DOST-FNRI PhilFCT IDs E014/E015/E011/E012/E008/E101/E102 for saba, boiled saba, lakatan, latundan, ripe Cavendish, banana cue, and turon. All values are per 100 g edible portion and the names retain preparation/variety distinctions. |
| Focused regression | Passed 12/12 local Philippine food tests. The `banana` all-provider search returns the seven local rows and makes no Open Food Facts request; `saging` aliases resolve to the same set. |
| `npm run verify:release` | Passed lint, typecheck, 522 tests across 102 files, production build, 4/4 disposable-runner guards, and 21/21 production HTTP smoke requests. |
| Source and scope | Data matches the [DOST-FNRI PhilFCT fruit table](https://i.fnri.dost.gov.ph/fct/library/food_content/E), including [Banana, saba](https://i.fnri.dost.gov.ph/fct/library/report/3596) and [Banana, saba, boiled](https://i.fnri.dost.gov.ph/fct/library/report/3597). No USDA request or hosted database change was made. The only live provider call during this check was the pre-change `banana` search, which returned 429. A post-change signed-in browser search remains unverified. |

## 2026-12-30 hosted backup capability check

| Check | Result |
| --- | --- |
| Hosted plan | Read-only Supabase metadata confirms ATHLEAT is on the Free plan. Current Supabase guidance says it has no automatic daily backups and recommends owner-run CLI exports stored off-site. |
| Local backup tools | `supabase` and `pg_dump` are absent. `docker info` fails with permission denied to the Docker Desktop engine. |
| Data safety | No production export or restore was attempted; no user data, project setting, or billing plan changed. Backup and restore rehearsal remain release blockers. |

## 2026-12-30 hosted Auth signup grant recheck

| Check | Result |
| --- | --- |
| Approved statement | Re-ran `REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated` on the hosted ATHLEAT project. The pre-check already showed no effective execute for `anon` or `authenticated`, so the statement was idempotent. |
| Auth trigger | `public.handle_new_user()` remains attached to `auth.users` by `on_auth_user_created`; post-check confirms `anon` and `authenticated` still cannot execute it. No user rows or migration-history records changed. |
| Remaining Supabase security findings | Four authenticated app RPC warnings and disabled leaked-password protection remain. No RPC grant or Auth configuration was changed. |

## 2026-12-30 Next.js and React security update

| Check | Result |
| --- | --- |
| Dependency versions | `next` and `eslint-config-next` 16.5.3; `react` and `react-dom` 19.3.1. The install audit reported zero vulnerabilities. |
| `npm run verify:release` | Passed lint, typecheck, 521 tests across 102 files, production build, 4/4 disposable-runner guards, and 19/19 production HTTP smoke checks. |
| Development server | Restart reported an existing Next dev lock/PID. A retry with a separate output directory on port 3011 reported another server and exited. No process/listener remained afterward; the unknown lock was left untouched and temporary output removed. Production build/smoke passed, but the development server was not confirmed on the updated version. |
| GitHub Actions | Passed in [run 52574212629](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52574212629) on `c37ddac`, including `npm ci` and the release gate. |

## 2026-12-30 food detail HTTP verification

| Check | Result |
| --- | --- |
| Signed-out product detail | The production build returned `401` with `Sign in to view food details.` for `GET /api/nutrition/foods/open_food_facts/3017620422003`. |
| `npm run verify:release` | Passed lint, typecheck, 521 tests across 102 files, production build, 4/4 disposable-runner guards, and 20/20 production HTTP smoke checks. |
| GitHub Actions | Passed in [run 52578212047](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52578212047) on `c718421`; `npm ci` and the release gate succeeded. |
| Scope | The check used synthetic loopback Supabase configuration. Signed-in browser, live Supabase, and live provider checks were outside this run. |

## 2026-12-30 Open Food Facts endpoint compatibility review

| Check | Result |
| --- | --- |
| Current keyword endpoint | Official guidance still documents `/cgi/search.pl` as the keyword-search endpoint and counts it under the same 10-search-per-minute-per-IP ceiling. The guidance discourages search-as-you-type. |
| API v2 alternative | The official API notes that server-side v2 search is structured/filter search and does not support plain-text search, so it is not a drop-in replacement for ATHLEAT's free-text query. |
| Search-a-licious | It documents a dedicated `/search` API. Its response mapping and completeness for ATHLEAT's required nutrition and serving fields have not been checked. No live request was made. |
| Decision | Keep the paced `/cgi/search.pl` adapter until an isolated response-contract check verifies a replacement. Sources: [API guidance](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/) and [API cheat sheet](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/ref-cheatsheet/). |
| GitHub Actions | Release verification passed in [run 52569253970](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52569253970) for commit `de00940`. |

## 2026-12-30 account deletion scheduler HTTP verification

| Check | Result |
| --- | --- |
| Scheduler method and bearer | The built app returned `405` for GET with the expected bearer and `401` for POST with the wrong bearer. Neither request called the loopback RPC fixture. |
| Authorized scheduler POST | A separate loopback rehearsal returned `200` with only `{"deletedCount":2}` and `Cache-Control: private, no-store`. The synthetic backend received exactly one POST to the purge RPC with the fixture service-role credential. |
| `npm run verify:release` | Passed lint, typecheck, 521 tests across 102 files, production build, 4/4 disposable-runner guards, and 19/19 production HTTP smoke checks. |
| Remaining coverage | A mock supplied the count. Actual scheduler delivery, database deletion, hosted readiness, authenticated browser, and live provider checks were outside this run. |

## 2026-12-30 Open Food Facts search pacing

| Check | Result |
| --- | --- |
| Provider limit | The current Open Food Facts docs state 10 text-search requests/minute/IP. ATHLEAT now spaces distinct upstream searches at least 6.1 seconds apart in each server process; exact normalized repeats continue to use the five-minute cache. |
| Cancellation | A search waiting for its provider slot is cancelled without sending an upstream request. |
| Focused provider tests | Passed 20/20, including 15 distinct paced queries under the documented per-minute ceiling. |
| `npm run verify:release` | Passed lint, typecheck, 521 tests across 102 files, production build, 4/4 disposable-runner guard tests, and 18/18 production HTTP smoke checks. |
| Live provider and deployment scope | No live Open Food Facts request was made. The budget is process-local and does not coordinate separate app instances; Open Food Facts may also return global 503s. The legacy `/cgi/search.pl` integration remains for a separate compatibility review. |

## 2026-12-30 Philippines-only nutrition search boundary

| Check | Result |
| --- | --- |
| USDA search request | `provider=usda` now returns `400` at the authenticated API boundary and never calls the food provider. The service-level no-USDA guard remains as defense in depth. |
| Historical records | No saved USDA nutrition snapshots or the legacy provider-detail route were changed. |
| Focused checks | Passed route and provider tests, 28/28. |
| `npm run verify:release` | Passed lint, TypeScript, 520 tests across 102 files, production build, 4/4 disposable-runner guard tests, and 18/18 production HTTP smoke checks. Live Supabase, signed-in browser, and external provider checks were skipped by this standard gate. |

## 2026-12-29 hosted auto-RLS event-trigger grant hardening

| Check | Result |
| --- | --- |
| Disposable PostgreSQL behavior | Passed. After revoking `EXECUTE` from `PUBLIC`, `anon`, and `authenticated`, a synthetic `CREATE TABLE` in `public` still fired `ensure_rls` and enabled RLS. Effective execute was false for both API roles and the trigger remained enabled. Temporary container removed. |
| Hosted grant change | Applied `REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated`. Catalog verification confirms `anon`/`authenticated` execute is false, owner execute remains true, the `ensure_rls` trigger is active, and the Auth signup trigger remains active. No application rows, function body, or migration history changed. |
| Supabase security findings | The refreshed check no longer reports anonymous SECURITY DEFINER execution. Four authenticated profile/check-in RPCs remain because current application callers use them; their repository definitions derive the owner from `auth.uid()` and pin an empty search path. Leaked-password protection remains disabled. |
| Scope | This was a hosted privilege-only change and a local synthetic test. No user row contents were read. The hosted migration ledger remains empty, so the change is recorded here as standalone DCL pending protected schema reconciliation. |

## 2026-12-29 public table privilege hardening

| Check | Result |
| --- | --- |
| Hosted privilege metadata | Read-only catalog checks confirmed that `authenticated` has `TRUNCATE`, `REFERENCES`, `TRIGGER`, and PostgreSQL 17 `MAINTAIN` on current public app tables; `anon` has none. Supabase documents that the Data API does not use these privileges and the API roles cannot connect directly. No user rows were read. |
| Migration contract | Passed 1/1 test. The additive migration revokes only these four privileges for `PUBLIC`, `anon`, and `authenticated` on existing public tables and future `postgres`-created tables; it preserves row-level DML and `service_role`. |
| `npm run verify:release` | Passed lint, typecheck, 519 tests across 102 files, production build, 4/4 disposable-runner guards, and 18/18 production HTTP smoke requests. |
| PostgreSQL migration execution | Passed all 27 repository SQL migrations in order in a fresh, unexposed Supabase PostgreSQL 17.12.0.006 container. Post-run assertions confirmed 18 expected public app tables with RLS, local/estimated nutrition columns and source constraint, metric default, removal of the four client table-management privileges, retained authenticated row DML and `service_role` privilege, and the active Auth signup trigger. The container was removed. This did not exercise the CLI migration ledger, GoTrue/Auth HTTP, full Supabase stack, or browser. No hosted migration was applied. |

## 2026-12-29 hosted nutrition schema recheck

| Check | Result |
| --- | --- |
| Hosted catalog metadata | Read-only query confirmed the food-log source constraint accepts only `usda`, `open_food_facts`, and `custom`; estimate detail columns and `food_favorites` are absent. No user rows were read and no hosted write was attempted. |
| Source and migration cross-check | Local food actions can write `local`; estimate actions write `ai_estimated`/`user_estimated` and the missing estimate columns. Migration `20261206010000_local_philippine_foods.sql` permits these sources but also alters the absent favorites table, so it cannot be applied unchanged to the hosted schema. |
| Release impact | Local-food and estimated-meal saves plus favorite persistence are expected to fail until schema reconciliation is safely rehearsed and applied. |
| Focused migration contract | Passed 1/1 tests after asserting both estimate source values remain allowed. |
| `npm run verify:release` | Passed lint, typecheck, 518 tests across 101 files, production build, 4/4 disposable-runner guards, and 18/18 production HTTP smoke requests. The standard gate skipped live Supabase, authenticated browser, and provider checks. |

## 2026-12-29 sign-in return URL verification

| Check | Result |
| --- | --- |
| Production redirects | All five protected-page requests returned 307 to same-origin `/login` with the full requested path and query in `next`, including `/settings/profile?section=targets`. |
| `npm run verify:release` | Passed lint, typecheck, 518 tests across 101 files, production build, 4/4 disposable-runner guards, and 18/18 HTTP smoke requests using synthetic loopback Supabase configuration. |
| Authenticated browser and integrations | The standard gate skipped sign-in completion, live Supabase, and live providers. |

## 2026-12-29 metric profile default

| Check | Result |
| --- | --- |
| Profile defaults and migration contract | Passed 12/12 focused tests. A saved imperial profile remains imperial; the new additive migration changes only the database default to metric. |
| `npm run verify:release` | Passed lint, typecheck, 518 tests across 101 files, production build, 4/4 disposable-runner guards, and 18/18 HTTP smoke requests. |
| PostgreSQL and hosted database | Not run. Docker API access is denied and the Supabase CLI is unavailable. No hosted schema or data was changed. |
| Hosted metadata review | Fresh read-only project checks confirmed an empty migration ledger, RLS enabled on eleven public tables, no app tables in `athleat_private`, the `handle_new_user()` grant restriction, and the remaining Auth/security/performance advisor findings. No user row contents were queried. See [HOSTED_SCHEMA_RECONCILIATION.md](HOSTED_SCHEMA_RECONCILIATION.md). |
| Authenticated browser and providers | Not run by the standard release gate; signed-in meal/workout journeys and live external providers remain separate checks. |

## 2026-12-29 account deletion scheduler preflight

| Check | Result |
| --- | --- |
| Worker and configuration tests | Passed 8/8 across the cron route and availability tests. |
| `npm run verify:release` | Passed lint, typecheck, 517 tests across 101 files, production build, 4/4 disposable-runner guards, and 18/18 HTTP smoke requests. The built server returned the deletion worker's JSON `401` for the wrong bearer with the worker enabled in the loopback smoke process. |
| Scheduler and browser coverage | The standard gate skipped disposable Supabase integration, authenticated browser checks, and live providers. The new check verifies wrong-bearer rejection. Successful scheduled purges still require a disposable rehearsal and verified production delivery. |

## 2026-12-29 composite foreign-key index follow-up

| Check | Result |
| --- | --- |
| Focused migration contract | Passed 9/9 tests, including all four composite-FK child index column orders. |
| `npm run verify:release` | Passed lint, typecheck, 517 tests across 101 files, production build, 4/4 disposable-runner guards, and 17/17 production HTTP smoke routes. |
| Disposable SQL execution | Not run. Docker could not connect to its Linux engine pipe and the Supabase CLI is unavailable in this shell. The SQL is protected by a focused static contract but still needs a fresh disposable PostgreSQL migration rehearsal. |
| Hosted Supabase grant check | After explicit user approval, applied the exact one-line `REVOKE` on `handle_new_user()`. Catalog verification confirms anon/authenticated execute is false, the active Auth signup trigger remains attached, and the function body is unchanged. The refreshed security advisor no longer reports this function. No user rows changed and no migration-history row was added. The history remains empty and the visible schema lacks later local app tables; reconcile the full schema and backup/restore before applying migrations. |
| Local Auth runtime | The temporary inbound firewall rule is absent, but ports 3000, 3528, and 54321–54324 have no listeners. Docker API access is denied and no Supabase CLI is installed, so no authenticated browser or fresh PostgreSQL migration run could be started. |
| Hosted schema catalog | Confirmed eleven public app tables with RLS enabled, no app tables in `athleat_private`, no recorded migration versions, and seven later repository tables absent. Existing `workout_sets.load_lb` has the pounds-migration comment; `body_measurements` has check-in columns; hosted profile default is metric versus the local imperial migration. No user row contents were read. See [HOSTED_SCHEMA_RECONCILIATION.md](HOSTED_SCHEMA_RECONCILIATION.md). |
| Authenticated browser/providers | Skipped by the standard release command; no live meal/workout session or external provider calls were performed. |

## 2026-12-29 final readiness cross-check

| Check | Result |
| --- | --- |
| Git and CI | `main` and `origin/main` match at `f204927`. GitHub Actions run [52529577382](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52529577382) completed successfully, including `npm run verify:release`. No new source code changed during this cross-check. |
| Hosted Supabase, read-only | The connected project remains `ACTIVE_HEALTHY`, but its recorded migration list is empty. Its visible application inventory contains only 11 original public tables; the later saved-meal, routine, favorite, schedule, meal-plan, and account-deletion tables are absent, and no tables were listed in `athleat_private`. Food and workout tables report nonzero row counts. No user rows were read, and no hosted SQL writes or settings changes were made. |
| Security advisor, read-only | Supabase still warns that `handle_new_user()` and platform-owned `rls_auto_enable()` are publicly executable `SECURITY DEFINER` functions; four profile/check-in definer RPCs are authenticated-only and use `auth.uid()`. Leaked-password protection remains disabled. Automatic review rejected the exact hosted grant migration; a follow-up read-only query confirmed the grants and active Auth trigger were unchanged. The migration remains unapplied remotely. |
| Codex usage and retry schedule | A read-only check at 21:27 Asia/Manila confirmed ordinary usage was allowed. Account-specific percentages and credit balance are not retained in repository docs. At 21:36, a local project-bound ATHLEAT task was activated through 18:00 Asia/Manila on December 30. It re-reads usage each run, skips work quietly on a quota block, and retries on the next scheduled hour. The previous chat-only task was paused after its last run could not access this workspace. |
| Current release gates | Hosted schema reconciliation and backup/restore verification, Auth/SMTP, scheduled account deletion, the temporary firewall-rule removal, privacy/terms, support contact, license, and hosting remain open. The requested 18:00 deadline on December 29 had already passed, so the next upcoming 18:00 was set as the schedule stop. |

## 2026-12-29 favicon metadata and 24-migration verification

| Check | Result |
| --- | --- |
| Tab icon | Removed the root layout's stale `/athleat-mark.svg` reference; no such file exists. Next.js now uses the existing root `src/app/favicon.ico`. Production smoke asserts that `/login` includes the favicon link and `/favicon.ico` returns the exact committed ATHLEAT ICO bytes. |
| Local dev route | An existing server on port 3000 was detected, so no duplicate was started or stopped. Its public `/login` route returned 200 with manifest and favicon links, no missing-SVG link, and `/favicon.ico` bytes matching the ATHLEAT asset. Protected pages were not requested. |
| Local dependency and build recovery | The reported Next.js and Tailwind loader paths resolve in the current install. A clean optimized production build and production HTTP smoke passed; the screenshot's overlapping dev-server state was not recreated. No package changed. |
| Disposable migrations and Auth | Pinned Supabase CLI 3.5.0 applied all 24 migrations in a fresh, uniquely named loopback project. `npm run verify:release --live` passed the two-user integration, including synthetic Auth signup after the trigger execute grant was revoked. Other checks covered targets, local foods, plan copy/conversion, workout scheduling, record isolation, AI quota concurrency, and account deletion. |
| Release gate | `npm run verify:release --live` passed lint, typecheck, 516 tests across 101 files, production build, 4/4 disposable-runner guards, and 17/17 production HTTP smoke routes. |
| GitHub Actions | Runs [52525591561](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52525591561) and [52528594847](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52528594847) passed for pushed checkpoints `2e35694` and `1ce4c0e`. |
| Cleanup and safety | Stopped only the uniquely named disposable stack; its volume was preserved. The verified API URL was loopback only. No hosted database, user data, paid service, or production setting was changed. |
| Firewall cleanup | Removing the exact temporary inbound rule returned `Access is denied`; the rule remains and still needs an elevated PowerShell session. |
| Remaining checks | The user's original browser tab was not hard-refreshed, so its cached favicon is unverified. Hosted schema reconciliation, authenticated browser journeys under the current firewall rule, production email/scheduler settings, public owner choices, and live provider checks remain open. |
| Hosted catalog recheck, read-only | The connected ATHLEAT project still has no recorded migration versions and only the 11 core public app tables; no tables were listed in `athleat_private`. Existing food/workout tables contain records, but no row contents were read. Do not replay the local chain until the full schema, migration history, backup, and restore path are reconciled. |
| Hosted grant recheck, read-only | Supabase still reports leaked-password protection disabled. Six public `SECURITY DEFINER` functions are present: `handle_new_user()` and `rls_auto_enable()` have `PUBLIC` execute; the four profile/check-in RPCs are granted to `authenticated` only and use `auth.uid()`. `handle_new_user()` remains attached to the Auth user-created trigger; `rls_auto_enable()` remains attached to the `ensure_rls` event trigger. The local grant migration was not applied remotely. |

## 2026-12-29 hosted schema and local runtime follow-up

| Check | Result |
| --- | --- |
| Git and local app | At the start of this audit, `main` matched `origin/main` at `865ff7b`. The signed-in local dashboard loaded on port 3000 and the browser tab showed the ATHLEAT favicon. Existing nutrition and workout summaries rendered; planned meals and training schedule showed safe load-error states. |
| Hosted schema, read-only | The configured project reported healthy service status, but migration history had no recorded versions. Its 11 visible core public tables omit seven later repository tables: `saved_meals`, `workout_routines`, `workout_routine_exercises`, `food_favorites`, `workout_schedule`, `meal_plans`, and `account_deletion_requests`. Existing food/workout tables report nonzero row counts; no row content was inspected. The private schema and complete grant inventory were not assessed. |
| Dashboard and safety boundary | The missing `meal_plans` and `workout_schedule` tables match the two signed-in dashboard panels that fail. The 23 local migrations were verified only on disposable projects. No hosted migration, SQL write, or settings change was made. Reconcile all objects and verify backup/restore before planning changes. |
| Trigger grants | Added migration `20261229130000_restrict_auth_trigger_rpc.sql` to revoke API-role execution of the Auth signup `SECURITY DEFINER` trigger function. The existing trigger is not replaced. Its focused static contract passed; it was not applied remotely, and the live Auth-trigger path was not integration-tested. |
| Local services | `supabase status` could not run because the Supabase CLI is missing; Docker had no running containers. Authenticated local end-to-end checks therefore remain blocked. The temporary inbound firewall rule still requires elevated PowerShell cleanup. |
| Security review | Supabase reported leaked-password protection disabled and security-definer routine grant warnings. Two inspected definitions are trigger routines; effective deployed grants still need review. No hosted Auth setting or grant was changed. |
| Release gate | `npm run verify:release` passed lint, typecheck, 516 tests across 101 files, production build, 4/4 disposable-runner guards, and 17/17 HTTP smoke routes. It skipped live Supabase and authenticated browser/provider checks. |
| GitHub Actions | Release verification run [52519901079](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52519901079) passed on security commit `b2cd9bc`. |
| Dependency audit | `npm audit` could not resolve `registry.npmjs.org` because DNS lookup failed. The dependency advisory report is unavailable; no dependencies were changed. |

## 2026-12-29 ATHLEAT favicon and local development recovery

| Check | Result |
| --- | --- |
| Tab icon source | Replaced the default Next.js `src/app/favicon.ico` with a valid 32×32 ICO generated from the existing ATHLEAT app mark. Root metadata and the manifest already referenced ATHLEAT assets. |
| Dependency and dev startup | `@tailwindcss/turbopack` resolves and imports from the repository root. Stopped the stale Next.js PID 7244; a fresh `next dev` reached Ready on port 3000 in the isolated runner. |
| `npm run verify:release` | Passed lint, typecheck, 515 tests across 100 files, production build, 4/4 disposable-runner guards, and 17/17 production HTTP routes, including `/favicon.ico`. |
| Browser verification | The initial embedded-browser view retained its prior error overlay. After starting a fresh `npm run dev` on port 3000, the signed-in dashboard loaded and `/favicon.ico` visibly showed the ATHLEAT heartbeat mark with no build overlay. The planned-meals and training-schedule dashboard cards still reported that their data could not be loaded; those backend paths were not re-tested in this pass. |

## 2026-12-29 extended authenticated E2E attempt

| Check | Result |
| --- | --- |
| Release gate | Passed lint, typecheck, 515 tests across 100 files, production build, 4/4 disposable-runner guards, and 17/17 production HTTP smoke checks. |
| Extended journey | The script adds saved-meal planning/conversion, workout set and rest-timer persistence, nutrition target history, and report-period checks. Its target input now uses 288 whole grams, matching the profile schema. `node --check` and `git diff --check` passed. |
| Public responsive preview | Passed 72 combinations for sign-in, registration, and password recovery across eight viewport widths and all three themes. No horizontal overflow or browser runtime errors were reported; outbound browser requests were restricted to the local preview. |
| Authenticated browser | Blocked before sign-in: the browser's POST to the local Auth port 54321 timed out. The inbound ATHLEAT firewall rule was enabled. Attempts to refine its address filter and remove it returned `Access is denied`; this session could not isolate whether the firewall or Docker loopback forwarding caused the timeout. |
| Cleanup | Stopped the 12 named disposable journey containers with volumes preserved. Ports 54321–54324 and 3528 have no listeners. No hosted data or live providers were used. The firewall rule remains enabled. |

## 2026-12-29 populated migration 20–23 upgrade rehearsal

| Check | Result |
| --- | --- |
| Isolated baseline | Supabase CLI 3.5.0 started project `athleat-upgrade-v20-f97bc8c` on loopback with only migrations 1–20. A synthetic account, profile, goal/target, USDA food log, routine, in-progress workout with ten sets, and weight check-in were captured before upgrade. |
| Migration application and preservation | `supabase migration up` applied migrations 21–23; `migration list` matched all 23 local versions. Deep equality passed for the captured profile, goal, target, USDA log, routine/exercise, workout/exercise, all ten sets, and check-in measurements. |
| Migration-specific behavior | The seven-day deletion request/cancel flow passed without purge. Migration 22 accepted a local food log and favorite while the USDA row remained readable. Migration 23 accepted a new 16-set routine while preserving the existing ten-set routine. |
| Cleanup and scope | The exact project was stopped without `--no-backup`; its synthetic volume remains preserved for inspection. No hosted project, production data, or app dependency was used. The test ports have no listeners. |

## 2026-12-29 PWA offline navigation follow-up

| Check | Result |
| --- | --- |
| Worker behavior | Passed 3/3 tests. Install precaches only `/offline.html`; failed GET navigations use the static fallback; write requests, API-mode requests, and successful online navigations pass through. |
| Public asset route policy | Passed exact-path tests for the offline page and worker. The production smoke test initially exposed the offline page being sent to login; after the proxy bypass fix, both `/offline.html` and `/service-worker.js` returned 200. Protected route redirects and unauthenticated API 401 responses also passed. |
| Local PWA browser check | Passed in Chromium. After the production worker activated, the test confirmed Cache Storage contained only `/offline.html`, switched the browser offline, loaded the fallback through a failed `/nutrition` navigation, then restored connectivity and reloaded sign-in. No account or live service was used. |
| `npm run verify:release` | Passed lint, typecheck, 515 tests across 100 files, production build, 4/4 disposable-runner guards, and 16/16 production HTTP smoke routes. Live Supabase, authenticated browser, and external provider checks were skipped. |
| Privacy boundary | No authenticated HTML, Supabase API response, user data, or write is stored by the service worker. Real HTTPS installation and offline launch remain unverified. |

## 2026-12-29 reliability follow-up

| Check | Result |
| --- | --- |
| Workout progression history cap | Passed. A 51-row result sets `progressionHistoryIncomplete` and only 50 workouts are sent to detail loading; existing sparse-history behavior remains unchanged. |
| Nutrition packaged-search retry | Passed focused component source-contract coverage (16/16). Provider warnings and request errors restore the retry action without removing local results. |
| Root route error boundary | Passed focused render test and production build. The fallback provides a retry control and does not render private server error text. A direct browser request against a down local Supabase probe was not completed because this process-isolated runner could not connect to its local app server. |
| `npm run verify:release` | Passed lint, typecheck, 511 tests across 99 files, production build, 4/4 disposable-runner guards, and 14/14 production HTTP smoke routes. Live Supabase, authenticated browser, and external provider gates were skipped. |

## 2026-12-29 authenticated nutrition export follow-up

| Check | Result |
| --- | --- |
| Authenticated nutrition CSV E2E | The first version of the assertion passed against the disposable local project. After logging rice in all four meal categories, it requested a single-day CSV while passing a different `userId` and verified the session-owned response, exact header and attachment name, `private, no-store`, and four local 100 g / 129 kcal rows. |
| Final E2E assertion refinement | Passed in the authenticated local production-browser run. The script records a before snapshot, verifies exactly one matching row was added per meal type, and checks rice macro values so existing entries do not make reruns fail. Playwright resolved from the existing global CLI install and browser cache; no project dependency was added. |
| Browser regression | The final authenticated production-browser run passed 216 route/theme/viewport combinations across eight widths and three themes. Food query replacement, four meal categories, mocked AI retry/save, workout completion, Progress checks, and the repeat-safe export assertion passed. The initial attempt stopped at mocked AI save because the local fake signing key was not configured in the app process; matching synthetic signing keys for the server and test made the run pass, with no application code change or live provider request. |
| Fixture and service cleanup | The exact disposable project's Auth admin listing contained zero `athleat-visual-<UUID>@example.com` accounts. All 12 named test containers are stopped with volumes preserved; no other stacks were targeted. The inbound TCP 54321–54324 firewall rule remains enabled but excludes loopback; removing it returned `Access is denied` and needs elevated PowerShell. No hosted account or data was used. |
| Other boundaries | The E2E checks the authenticated API response, not a production download. No live OpenAI/food-provider call or hosted service was used. |
| `npm run verify:release` after the final test refinement | Passed lint, typecheck, 508 tests across 98 files, production build, 4/4 disposable-runner guards, and 14/14 production HTTP smoke routes. It used the public loopback CI placeholder and skipped live Supabase and authenticated browser checks. |
| GitHub Actions | Run [52454902941](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52454902941) passed on commit `e4d244e`; it runs clean install and the standard release gate, not authenticated browser E2E. |

## 2026-12-29 authenticated release follow-up

| Check | Result |
| --- | --- |
| `npm run lint` | Passed after the request-time and report-date fixes. |
| `npm run typecheck` | Passed. |
| `npm test` | Passed 508 tests across 98 files. |
| Production build | Passed on Next.js 16.4.5 in an isolated temporary project tree after the report-date fix. The combined release runner was not rerun after that final UI fix. |
| Disposable Supabase migrations and integration | Passed on an isolated loopback project with all 23 migrations. Two-user integration passed, including a 16-set routine save and persisted `set_number` values 1–16. No hosted data was accessed. |
| Authenticated production-browser E2E | Passed 216 route/theme/viewport combinations over 8 widths × 3 themes. The end-to-end journey verified second-query replacement and top-ranked home-cooked pork adobo; logging in all 4 meal categories; a mocked AI 503 retry followed by signed synthetic estimate/save; and completed bodyweight and loaded workouts with persisted progression checks. Page errors were zero. |
| Dashboard visual | 1280px and 1440px production screenshots showed no horizontal overflow or macro overlap. |
| GitHub Actions | Release verification run [52448559246](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52448559246) passed on commit `fe70970`, including clean `npm ci` and `npm run verify:release`. |
| Providers and cleanup | No live OpenAI or food-provider calls were made. At that earlier check the firewall rule was absent. The local Auth admin listing found no matching visual-test accounts; all 12 dedicated containers are stopped with volumes preserved and the relevant ports are closed. |

## 2026-12-29 dashboard macro responsive layout

| Check | Result |
| --- | --- |
| Dashboard summary regression | Passed 3/3 focused tests. Coverage verifies the summary stays within one dashboard column and places long macro labels above wrapping partial values. |
| `npm run verify:release` | Passed lint, typecheck, 505 tests across 98 files, production build, 4/4 disposable-runner guards, and 14/14 local production HTTP smoke routes. |
| GitHub Actions | Run [52431669671](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52431669671) for commit `7ba09f8` on `main` passed the full release gate. |
| Independent review | Confirmed the dashboard and summary used nested wide-screen column splits; the summary now keeps full card width for its macro group. |
| Live interaction | No signed-in 1280px/1440px visual check was run because local Supabase/Docker is unavailable. |

## 2026-12-29 cross-tab theme synchronization

| Check | Result |
| --- | --- |
| Theme regression | Passed 6/6 tests covering remote allowed theme values, unrelated storage keys, storage clear fallback to Blue, same-tab notifications, and unsubscription. |
| `npm run verify:release` | Passed lint, typecheck, 504 tests across 98 files, production build, 4/4 disposable-runner guards, and 14/14 local production HTTP smoke routes. |
| GitHub Actions | Run [52430344680](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52430344680) for commit `5e16c81` on `main` passed the full release gate. |
| Independent review | Confirmed the previous provider only notified its own tab and that the browser storage event closes the gap while retaining same-tab updates. |
| Live interaction | A real multi-tab browser test was not run. Docker access was denied and Supabase ports had no listeners; authenticated and external-provider checks were skipped. |

## 2026-12-29 pending-form data-loss follow-up

| Check | Result |
| --- | --- |
| Training form regressions | Passed 7/7 focused source-contract tests covering workout set fields, custom exercise fields and failure retention, reschedule pending controls, and entry-scoped editor closing. |
| `npm run verify:release` | Passed lint, typecheck, 503 tests across 98 files, production build, 4/4 disposable-runner guards, and 14/14 local production-build HTTP smoke routes using public loopback CI placeholders. |
| GitHub Actions | Run [52426996009](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52426996009) for commit `c27403b` passed the full release gate. |
| Independent review | Confirmed create failures keep the custom exercise draft retryable and unrelated schedule success preserves the reschedule form. Profile save is on a read-only review step. |
| Live interaction | Not run. Authenticated browser and disposable database verification remain blocked by unavailable local Supabase/Docker services. |

## 2026-12-29 Training set-save protection

| Check | Result |
| --- | --- |
| Training regression | Passed 4/4 focused layout tests. A source-contract assertion checks that repetitions, load, set type, completion, and notes all disable while the save/action is pending. |
| `npm run verify:release` | Passed lint, typecheck, 500 tests across 98 files, production build, 4/4 disposable-runner guards, and 14/14 HTTP smoke routes using public loopback CI placeholders. |
| GitHub Actions | Run [52422601818](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52422601818) for commit `4531f74` passed `npm ci` and the full release gate. |
| Independent review | Confirmed the controls covered by the lock, the existing pending action buttons, and that failure leaves the mounted form available for retry. |
| Live interaction | Not run. Authenticated browser and database verification remain blocked by the unavailable local Supabase/Docker stack. |

## 2026-12-29 meal reliability and hosted CI

| Check | Result |
| --- | --- |
| `npm run verify:release` with CI placeholders | Passed lint, typecheck, 499 tests across 98 files, production build, 4/4 disposable-runner guards, and 14/14 HTTP smoke routes. The public Supabase values were fake loopback CI placeholders; no live provider was called. |
| GitHub Actions | Hosted runs for commits `01da3f6` and `8fae162` passed after clean `npm ci` and the complete release gate. The workflow uses read-only repository permission and a standard runner. |
| Nutrition save failures | Focused retry and layout checks passed 27/27 for the initial fix and 17/17 for the edit follow-up. Food, custom-food, edit/delete, and AI estimate save failures retain state and show feedback. |
| Routine set range | The application and database both accept 1–16 sets. The populated migration-20-to-23 rehearsal preserved an existing 10-set routine and saved a new 16-set routine. |
| Live services | Docker is unavailable. Live Supabase, authenticated browser, and external provider checks were skipped. |

## 2026-12-29 cross-review reliability fixes

| Check | Result |
| --- | --- |
| `npm run verify:release` | Passed lint, typecheck, 492 tests across 96 files, production build, 4/4 disposable-runner guard tests, and 14/14 HTTP smoke checks. |
| Workout timezone regressions | Passed analytics, Progress loader, and AI context tests. A workout near midnight remains on its saved local day across both UTC−12/UTC+14 boundary directions; counts, muscle sessions, and exercise progression use that date. |
| Account deletion readiness | Passed availability/action/cron tests for missing Supabase URL and whitespace-padded environment values. The cron route continues to fail closed and trims values before client creation. |
| Password policy | Passed a config guard that checks local Supabase Auth rejects passwords below the app's eight-character registration/recovery minimum. A live Auth API rejection test was not run. |
| Onboarding | Source-level regressions cover double-activation locking, Back/Continue pending states, step announcement, and hidden destination navigation. No authenticated browser interaction was run. |
| Live services | The runner skipped live Supabase and authenticated browser/provider checks. The disposable stack was not started and no hosted service was contacted. |

## 2026-12-29 Philippine home-cooked catalog expansion

| Check | Result |
| --- | --- |
| Sourced local catalog | Added pancit molo (PhilFCT R100, w/ MLP), DOST-FNRI adobong langka at sitaw with ground chicken, and bangus en tocho with mustasa with source-specific serving descriptions and nutrients. |
| Focused local-food/provider tests | Passed 28/28. Alias lookup, exact serving basis, macros, and DOST-FNRI attribution are asserted; local matches remain provider-local. |
| Local nutrition export regression | Account-export suite passed 11/11, including a logged PhilFCT row, owner filter, local source and scaled macros in the CSV, and an empty second-user mock. This is unit coverage, not a live authenticated export. |
| Authenticated export route wiring | Route suite passed 7/7; the mocked server client is asserted as the same client passed to the export loader. This does not exercise cookie auth or database RLS. |
| Authenticated browser account export | The responsive harness now checks account JSON version, session email, and matching profile identity while adding an irrelevant `userId` query parameter. `node --check` and `git diff --check` passed. The browser/database journey was not rerun because the disposable stack is stopped; this assertion is not yet release evidence. |
| `npm run verify:release` | Passed lint, TypeScript, 485 tests across 94 files, production build, 4/4 disposable-runner guard tests, and 14/14 production HTTP smoke checks. Coverage includes paged nutrition, workout, and Progress data, plus stale food-detail selection protection. |
| Auth callback failure paths | Callback route suite passed 5/5, including client initialization rejection, exchange rejection, returned Supabase error, missing code, and successful safe redirect. |
| AI cancellation | Route, estimation, and shared OpenAI suites passed 18/18; cancellation signal propagation and timeout composition were verified with mocked fetch. No live provider call was made. |
| Live providers and browser | Not run. No Open Food Facts request was made; export of a logged local food through a live authenticated app/database session remains open. |
| Workout progression failure handling | Focused workout data/layout/message checks passed 13/13. Failed supplemental history list or details now produce an incomplete-data notice without blocking workout logging; pain and manual-mode messages retain priority. |

## 2026-12-29 final reliability pass

| Check | Result |
| --- | --- |
| `npm run lint` and `npm run typecheck` | Passed in the full local release runner. |
| `npm test` | Passed 454 tests across 90 files after two workload-heavy tests received explicit 30-second per-test timeouts. The global timeout is unchanged. |
| `npm run build` | Passed on Next.js 16.4.5 in the full local release runner; no runtime source changed after that build. |
| Disposable runner guard tests | Passed 4/4, including loopback-only and `service_role` checks. |
| Production HTTP smoke | Passed 14/14 routes and assets; protected pages redirected and private APIs returned 401 without a session. |
| Live account deletion lifecycle | Passed against the loopback-only disposable Supabase project with synthetic users: seven-day deadline, cancellation and re-request, owner isolation, ordinary-user purge denial, and service-role purge/removal. |
| Combined live runner | The first run stopped at two five-second test timeouts. After increasing only those tests' local limits, the full suite and database lifecycle passed separately; the combined `--live` runner was not rerun as a single command. |
| External providers and browser | No new Open Food Facts or OpenAI call, and no new browser image-failure simulation. Earlier authenticated responsive browser checks remain documented below. |
| Disposable cleanup | At that earlier check, the local stack was stopped, its volume retained, and no listener remained on ports 54321–54324 or 3528. The temporary firewall rule was not present then. |

## 2026-12-29 full-stack local verification

| Check | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm test` | Passed 449 tests across 90 files. |
| `npm run build` | Passed on Next.js 16.4.5. |
| `npm audit --audit-level=low` | Passed; zero vulnerabilities in the full dependency tree. |
| Fresh local migrations | Supabase CLI 3.5.0 applied all 22 migrations on the isolated `athleat-fresh-verify` loopback project. |
| Two-user local integration | Passed auth, targets, meal logs/plans, workout scheduling and isolation, quota concurrency, plus a 150 g PhilFCT rice dinner log with source attribution, local date and scaled nutrient snapshot. A local favorite could not be read, updated or deleted by the second user. No external food or AI provider was called. |
| Production HTTP smoke | Passed 14/14 routes and static assets. |
| Authenticated responsive browser | Passed 189 route/theme/viewport combinations across seven widths and three themes. Check-in dialog focus, Calendar navigation and a signed-in weight CSV response (status, attachment and private-cache headers) also passed. |
| Infrastructure cleanup | At that earlier final check, the isolated stack was stopped with its synthetic volume preserved; ports 54321–54324 and 3528 had no listener. The temporary inbound firewall rule was not found in either Windows ActiveStore or PersistentStore then. |

## 2026-12-29 autonomous product reliability follow-up

| Check | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm test` | Passed 442 tests across 89 files. |
| `npm run build` | Passed on Next.js 16.4.5; all current routes compiled. |
| Focused regression tests | Passed for target-history paging (11), local food/search (18), meal-estimation route (10), progress reports (3), and workout actions (32). |
| Authenticated database and provider flows | Not run. Local Supabase port `54321` is unavailable, the CLI is not installed, and no live provider calls were made. No hosted project or production data was accessed. |

## 2026-12-28 meal and workout UI simplification

| Check | Result |
| --- | --- |
| Focused nutrition/training layout tests | Passed 11/11. Covers focused default actions, grouped food tools, preserved workout start, and available schedule/routine actions. |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm test -- --maxWorkers=2` | Passed 408 tests across 85 files. |
| Initial default-worker test run | One account-export test exceeded its 5-second timeout; isolated rerun passed 7/7. |
| `npm run build` | Passed on Next.js 16.4.5. |
| Browser verification | Not run. No local app or Supabase listener was available, so authenticated layouts could not be opened. |

## 2026-12-28 Philippines-local food search

| Check | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm test` | Passed 405 tests across 84 files. |
| `npm run build` | Passed on Next.js 16.4.5. |
| Focused provider and layout suite | Passed 23/23. Covers Open Food Facts-only search mode, disabled USDA search without network access, repeated-query cache, failure-cache behavior, post-429 cooldown, and the one-source search form wiring. |
| Live provider/browser | Not run. No live request was used to test or exceed the provider limit. Distinct Open Food Facts searches remain subject to its documented 10-per-minute-per-IP limit. |

## 2026-12-28 nutrition and training workflow verification

| Check | Result |
| --- | --- |
| `npm run lint` | Passed with no diagnostics. |
| `npm run typecheck` | Passed. |
| `npm test` | Passed 401 tests across 84 files. |
| `npm run build` | Passed on Next.js 16.4.5; authenticated application routes and APIs build as dynamic routes. |
| `node tests/integration/production-http-smoke.mjs` | Passed all 14 loopback HTTP checks, including anonymous redirects and API 401 responses. This does not test authenticated writes. |
| Nutrition, AI, and workout actions | Focused suites passed: nutrition component source-wiring checks 8/8, AI quota/interpretation coverage 14 across 3 files, workout action coverage 18/18. No UI click simulation was run. |
| Authenticated and provider flows | Not run. Local ports 3000 and 54321–54324 were unreachable; hosted Supabase health was unavailable. The local environment has no USDA or OpenAI key. No hosted data or live provider calls were used. |

## 2026-12-27 instant-navigation follow-up

| Check | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm test -- --reporter=dot` | Passed 389 tests across 84 files, including the Suspense fallback test. |
| `npm run build` | Passed. Dashboard and all authenticated routes retain dynamic rendering. |
| Signed-in dev overlay | Not rechecked. Explicit shared Suspense boundaries now wrap request-time content on all six authenticated pages. A signed-in local Supabase session was unavailable. |

## 2026-12-27 account deletion foundation

| Check | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm test -- --reporter=dot` | Passed 387 tests across 82 files, including malformed notice query regression cases and deletion UI/action/cron coverage. |
| `npm run build` | Passed on Next.js 16.4.5. `/api/cron/account-deletions` builds as a dynamic route; Dashboard, Nutrition, Workouts, Progress, and Calendar remain dynamic without the prior unstable-time warning. |
| Disposable SQL rehearsal | Migration `20261206000000` was applied to the preserved synthetic upgrade database. A rolled-back transaction verified the seven-day deadline, idempotent request, pre-deadline cancellation, post-deadline rejection, service-role-only purge grant, FK-safe cleanup, and zero remaining synthetic user-owned rows. |
| Fresh migration and browser | Not run. The new migration still needs a fresh 21-migration stack and live integration case. Authenticated browser checks remain open because local Supabase loopback timed out; no hosted database was accessed. |
| Firewall cleanup | The temporary inbound rule still needs removal from elevated PowerShell; this session could not remove it. |

## 2026-12-27 screenshot regression pass

| Check | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm test` | Passed 369 tests across 77 files. |
| `npm run build` | Passed. Dashboard, Nutrition, Workouts, Progress, and Calendar are dynamic routes; no unstable-time prerender warning appeared. |
| Nutrition UI regressions | Focused component test passed with the wide-breakpoint assertion. The nutrition layout test passed with distinct planner and saved-meal keys for matching dates. |
| Authenticated dev runtime | Not reverified. The preserved local Supabase containers started, but the host health request to `127.0.0.1:54321` timed out. The containers were stopped with volumes preserved; no hosted project or data was accessed. |

## 2026-12-27 Phase 08A continuation

| Check | Result |
| --- | --- |
| `node scripts/verify-release.mjs` | Passed lint, TypeScript, 367 Vitest tests across 77 files, production build, three disposable guard tests and 14 production HTTP checks. |
| Fresh local migration chain | Supabase CLI 3.5.0 started the ATHLEAT local stack. Migration status targeted `127.0.0.1:54322` and matched all 20 repository migrations through `20261205021000`. |
| Live two-user integration | The full standalone integration script passed on the local stack. It covered synthetic Auth users, onboarding and target history, RLS isolation, favorites, plan copying and conversion, workout scheduling and concurrency, snapshot protection and AI quota concurrency. |
| Live runner | After the fixture date correction, `node scripts/verify-release.mjs --live` passed the full local sequence, including lint, TypeScript, 367 Vitest tests, production build, three disposable guard tests, 14 production HTTP checks, and the two-user Supabase integration suite. |
| Public browser | Playwright 1.65.2 with headless Chromium passed 63 route, viewport and theme combinations on the latest production build. |
| Authenticated browser | With a synthetic onboarded account, login, all 189 route/theme/viewport combinations, check-in interaction, calendar navigation, and account export passed. The former `/progress?view=body` overflow failure was a false positive: its table is contained in a horizontal scroll region, while the document itself cannot scroll horizontally. The end-to-end assertion now tests actual window movement, and the rerun passed. The synthetic account was removed. |
| Check-in keyboard change | Offline Chromium and the authenticated app confirmed focus entry, reverse and forward wrapping, Escape dismissal, and opener focus restoration with the dialog kept mounted. Lint, typecheck, all 367 tests, and the production build passed after the fix. The implementation and corrected end-to-end assertion are committed locally. |
| Upgrade migration rehearsal | A separate nine-migration synthetic baseline upgraded through all 20 versions ending `20261205021000`. Representative profile, target, food, workout, exercise, set, and check-in values survived. The exact synthetic Auth user was deleted; temporary containers stopped with volumes preserved. |
| Provider and dependencies | Open Food Facts HTTPS and the corrected known, missing and invalid barcode cases were verified. The current production dependency audit reports zero advisories. OpenAI was not called; no local `OPENAI_API_KEY` was configured. |
| Runtime log | Routes responded, but Next logged unstable `Date.now()` values during Supabase Auth session reads while prerendering. This remains to investigate. |
| Firewall cleanup | The temporary inbound rule excludes loopback and the test ports have no listeners. Removal was attempted after testing but Windows returned Access Denied from this session; elevated PowerShell is still required. |

## 2026-12-05 Phase 08A

| Check | Result |
| --- | --- |
| Release runner | Passed lint, TypeScript, 366 Vitest tests across 77 files, three disposable guard tests, the production build and 14 unauthenticated production HTTP checks. |
| Public browser | Playwright 1.65.2 with headless Chromium passed 63 route, viewport and theme combinations for sign-in, registration and password recovery. The browser and production server ran on the same Windows host with external browser requests blocked. Signed-in browser journeys remain pending. |
| Open Food Facts | The live v3.6 response exposed aggregate nutrition and an empty legacy nutrient object. The corrected adapter returned usable nutrition for `3017620422003`, a missing-product 404 for `0000000000000` and a validation 400 for invalid input. The authenticated API path still requires a disposable account. |
| Production dependencies | `npm audit --omit=dev` reported zero advisories on the Windows host at the time of the check. |
| Supabase | CLI 3.5.0 initialized the loopback configuration. Windows requires a restart and WSL2 cannot start in this session. The Docker engine, full fresh migration chain, separate data-preserving upgrade, live Auth, RLS, RPC, concurrency and quota checks remain pending. |
| OpenAI | No live credential or provider call was used. The live quota and the configured provider response remain unverified. |

## 2026-12-05 Phase 08

| Check | Result |
| --- | --- |
| `node scripts/verify-release.mjs` | Passed lint, TypeScript, 365 Vitest tests in 77 files, production build, three runner guard tests, and 14 production HTTP checks. |
| Smoke timing | Next reported ready in 880 ms. The first route responded in 1,323 ms. Each assertion had a named deadline. The previous timeout did not recur, and its cause is undetermined. |
| `node scripts/verify-release.mjs --live` | Blocked at preflight because no disposable stack was configured and explicitly opted in. No database, isolation or concurrency test executed. |
| Backup | A temporary allowlisted copy contained 304 files, including the corrective migration and Vitest config. The check confirmed that the local environment file and dependency tree were excluded. |
| Signed-in and providers | The browser runner syntax passed. No authenticated browser, physical camera, provider or registry audit result was recorded. |
| Git | The source directory has no Git metadata. No verified comparison base or changeset is available. |

Use the current [migration verification guide](LOCAL_MIGRATION_VERIFICATION.md) for commands. Commands recorded in earlier checkpoints describe those earlier runs.

## 2026-12-05 Phase 07

| Check | Result |
| --- | --- |
| Lint | Passed. The new release and browser scripts also passed focused lint. |
| TypeScript | Passed without incremental compilation. |
| Vitest | 352 tests passed in 77 files. |
| Production build | Passed on Next.js 16.4.5. |
| Production HTTP smoke | 14 of 14 passed on a sequential retry. The first run timed out before reporting a route. |
| Local migration and browser runners | Syntax checked. The live two-user suite and optional signed-in Chromium suite remain unexecuted. |
| Provider and dependency checks | No new hosted provider or registry audit result. Prior environment blockers remain documented. |
| Git | The current folder lacks Git metadata. The branch, recent commits, and comparison against a confirmed checkout are unavailable. |

See [Release readiness](RELEASE_READINESS.md) for the remaining gates.

## 2026-12-05 Phase 05 continuation

| Check | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm run typecheck -- --incremental false` | Passed. |
| `npm test` | 328 tests passed in 73 files. |
| `npm run build` | Passed. |
| Production HTTP smoke | 14 of 14 passed, including the protected nutrition-targets deep link. |
| Supabase verification | Script syntax checked. Live concurrent meal copies and historical snapshot immutability still require a disposable stack. |
| Browser and providers | No new signed-in browser or live provider verification. Existing connectivity blockers remain open. |

## 2026-12-05 Phase 05

| Check | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm run typecheck -- --incremental false` | Passed. |
| `npm test` | 310 tests passed in 68 files. |
| `npm run build` | Passed. Both `/calendar` and `/api/account/export` are in the production output. |
| `node tests/integration/production-http-smoke.mjs` | 13 of 13 passed, including the protected calendar redirect and JSON 401 for anonymous export. |
| Two-user Supabase verification | Script syntax checked. Live cases for favorite isolation, planned conversion, scheduling, historical snapshots and quota contention remain pending on a disposable stack. |
| Browser and providers | Existing localhost isolation and provider DNS blockers remain open. No new signed-in browser or live provider result was recorded. |

See [Disposable Supabase verification](LOCAL_MIGRATION_VERIFICATION.md) for the consolidated migration order and expected outcomes.

## 2026-12-05 Phase 04

| Check | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm run typecheck -- --incremental false` | Passed. |
| `npm test` | 269 tests passed in 58 files. Scanner tests use simulated browser APIs. |
| `npm run build` | Passed with Next.js 16.4.5. |
| `node tests/integration/production-http-smoke.mjs` | 11 checks passed using a loopback production child process and synthetic public configuration. |
| Browser network | Next reported ready at `127.0.0.1:3528`; the in-app browser timed out and a separate shell also could not connect. The same-process smoke reached its own listener. No authenticated viewport, camera hardware or installation checks ran. |
| Disposable Supabase | Port 54321 refused the connection. Docker, Podman, Supabase CLI and psql were absent. WSL reported itself uninstalled. Syntax validation passed for the expanded integration script; SQL and auth execution remain pending. |
| External providers | The direct Open Food Facts request failed before HTTP because its host did not resolve. No live provider or paid AI workflow was verified. |
| Git | `git rev-parse`, worktree listing and remotes found no Git repository at ATHLEAT. Adjacent and Codex workspace checks did not identify a matching checkout. GitHub CLI could not reach its API. |

### Reproduction and environment recovery

- From a host terminal that shares the browser's network, run `npm run build` and `npm run start -- --hostname 127.0.0.1 --port 3528`. Visit `http://127.0.0.1:3528/login` from that host. Use disposable Supabase credentials for authenticated viewport testing.
- With Docker and the Supabase CLI available on an authorized host, run `supabase init` if the local configuration is absent, then `supabase start` and `supabase migration up --local`. Verify the target is disposable and local before running migrations. Allow confirmation-free synthetic email signups in the local Auth configuration. [Supabase local CLI setup](https://supabase.com/docs/guides/local-development/cli/getting-started)
- Set `ATHLEAT_TEST_SUPABASE_URL` to `http://127.0.0.1:54321` and set `ATHLEAT_TEST_SUPABASE_KEY` to the local publishable key in that terminal. Run `node tests/integration/supabase-phase03.mjs`. The script rejects other origins. It verifies recipe copies, routine edit and duplication, empty-plan rollback, only one active workout after concurrent starts, owner isolation, and quota contention.
- To test the reset boundary, set `window_seconds` to 15 in the singleton `athleat_private.ai_quota_settings` row using a database owner on that disposable stack only. Keep the limit at 10. Run the same script with `ATHLEAT_TEST_QUOTA_WINDOW_SECONDS=15`. The fresh synthetic user's quota is exhausted concurrently and checked after the reported reset.
- Check runtime DNS from the same host with `Resolve-DnsName world.openfoodfacts.org`. Retry the documented lookup once that resolves. Confirm the intended checkout with `git rev-parse --show-toplevel` and `git remote -v` before reconciling any workspace edits.

## 2026-12-05 Phase 03

| Check | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm run typecheck -- --incremental false` | Passed. |
| `npm test` | 233 passed in 50 files. |
| `npm run build` | Passed, including the generated manifest. |
| Local production HTTP smoke | Nine checks passed. Login, manifest and both PNG icons returned 200. Anonymous workout and progress pages redirected to login. The barcode, Intelligence and meal interpretation routes returned JSON 401. |
| Browser | The in-app browser timed out at localhost. Responsive layout, authenticated interactions and installation were not verified. |
| External providers | Direct Open Food Facts verification stopped at DNS resolution. No authenticated or paid provider calls were made. |
| Local Supabase | Loopback port 54321 was unreachable. The CLI, Docker and psql were unavailable in this environment. npm could not resolve the registry for a CLI install. The integration script passed syntax validation only. |

### Reproduce the live checks

Use a disposable local Supabase stack at `http://127.0.0.1:54321`. Apply the full migration set and use local Auth with test email confirmation disabled. Keep the initial quota settings at 10 requests per 600 seconds for this script. Provide the local publishable key through `ATHLEAT_TEST_SUPABASE_KEY` and the loopback URL through `ATHLEAT_TEST_SUPABASE_URL`. Run `node tests/integration/supabase-phase03.mjs`. It creates two synthetic users and fixtures, checks session restoration and sign-out, attempts cross-user and anonymous reads and writes, and issues 16 concurrent quota requests. It rejects non-loopback projects and leaves its synthetic rows in the disposable database for inspection.

Separately verify the quota reset boundary on a disposable database by using a short controlled window, filling the quota, confirming a positive retry delay, waiting past the reported boundary, and confirming the next call succeeds. Exercise the signed-in saved-meal and routine UI, including double-submit behavior and transaction rollback when starting a second active workout.

## 2026-12-05 development checkpoint

| Check | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm run typecheck -- --incremental false` | Passed. |
| `npm test` | 210 passed in 44 files. |
| `npm run build` | Passed using Next.js 16.4.5 and Turbopack. |
| Local production HTTP smoke | Passed. Login returned 200. Anonymous workout page returned 307 with the login return path. Anonymous nutrition barcode API returned 401 with JSON. |
| Browser | The browser integration timed out reaching the local server. Rendered layouts and device tests remain open. |
| Live integrations | Authenticated Supabase, RLS isolation, persistence, external food providers, and optional AI calls were unverified. |

The initial audit recorded 195 passing and 3 failing tests. The build initially failed on the external Geist font fetch. The final rerun covered the Git-metadata-free workspace after the code changes. No migrations were written or applied.
## 2027-01-01 Cancel Intelligence requests when chat unmounts

- **Checkout** Continued on `main` at `10dfcb70214b01cfe1687b968f88fa88208fc1b4`; `.serena/` was not accessed.
- **Focused test** `npm run test -- src/features/intelligence/components/intelligence-chat.test.ts` passed 2/2. The checks cover unmount abort, fetch signal propagation, intentional abort handling, and concurrent-request guard.
- **Release gate** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 756/756 tests (147 files), production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/external-provider checks were skipped.
- **Limits** This does not exercise browser navigation or a live request, provider, Auth, RLS, or persisted data. No database, hosted service, provider, or secret was accessed.

## 2027-01-01 Recheck workout race migration runtime availability

- **Checkout** Clean `main` at `b562766b32eb6fb76f6daf8d6f4f3467e7acfef9`, matching `origin/main`.
- **Focused test** `npm run test -- src/features/workouts/completed-set-race-migration-contract.test.ts` passed 6/6; these are source-contract checks.
- **Blocked runtime** The Supabase CLI and `psql` are unavailable, Docker has no running containers, and loopback port 54321 is closed. No migration was applied. Actual lock/concurrency behavior remains unverified; no code changed, so `npm run verify:release` was not rerun.
- **Safety** No hosted database or production data was accessed; no tools were installed and no container was started.

## 2027-01-01 Preserve Nutrition logging drafts while saves finish

- **Checkout** Clean `main` at `92b5482aee2615e409f0bc4ec56b4c42aaa2c697`, matching `origin/main`.
- **Focused test** `npm run test -- src/features/nutrition/components/nutrition-layout.test.ts` passed 26/26 after the final contract assertions.
- **Release gate** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 757/757 tests (147 files), production build, disposable runner guards 4/4, and production HTTP smoke 25/25. Live Supabase and authenticated browser/external-provider checks were skipped.
- **Limits** These source-contract checks establish disabled controls during pending food-log and custom-food saves, not a browser event race or database persistence. No database, hosted service, provider, production data, or secret was accessed.

## 2027-01-01 Block workout completion during set writes

- **Checkout** Clean `main` at `d02348e33c2f38817b5b6aa830949cbe22ea966c`, matching `origin/main`.
- **Focused test** `npm run test -- src/features/workouts/components/training-layout.test.ts` passed 12/12.
- **Release gate** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 758/758 tests (147 files), production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/external-provider checks were skipped.
- **Limits** The new contract covers client pending-state propagation; this does not prove PostgreSQL serialization, Auth/RLS, or persisted workout behavior. No database, hosted service, provider, production data, or secret was accessed.

## 2027-01-01 Lock Profile fields during validation and save

- **Checkout** Clean `main` at `31935a871a9e381452b41c7db6d782df12fdc0c3`, matching `origin/main`.
- **Focused test** `npm run test -- src/features/profile/components/profile-wizard.test.ts` passed 4/4.
- **Release gate** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 759/759 tests (147 files), production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/external-provider checks were skipped.
- **Limits** Source-contract tests and the release gate do not prove persisted profile behavior or a browser event race. No database, hosted service, provider, production data, or secret was accessed.

## 2027-01-01 Preserve AI meal review while logging

- **Checkout** `main` at `86f14818f71fd853f417a222da961c589b06175d`, matching `origin/main` before the change; `.serena/` was not accessed.
- **Focused test** `npm run test -- src/features/nutrition/components/nutrition-layout.test.ts` passed 27/27.
- **Release gate** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 760/760 tests (147 files), production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/external-provider checks were skipped.
- **Limits** Review controls are disabled while the submit action is pending. Source tests and local HTTP smoke do not prove persisted logging, effective RLS, or database concurrency. No database, hosted service, provider, production data, or secret was accessed.

## 2027-01-01 Lock registration credentials while signing up

- **Checkout** `main` at `c195622eb85c573f5dd6146d4194f46a0b2b5a71`, matching `origin/main` before the change; `.serena/` was not accessed.
- **Focused test** `npm run test -- src/features/auth/components/register-form.test.ts` passed 2/2.
- **Release gate** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 761/761 tests (147 files), production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/external-provider checks were skipped.
- **Limits** The client lock does not prove signup email delivery, callback handling, or persisted Auth/RLS behavior. No database, hosted service, provider, production data, or secret was accessed.

## 2027-01-01 Lock password recovery fields during requests

- **Checkout** `main` at `ca7af6c8124a39af6c6ed227f5eb486a3c5615a5`, matching `origin/main` before the change; `.serena/` was not accessed.
- **Focused test** `npm run test -- src/features/auth/components/password-recovery-contract.test.ts` passed 4/4.
- **Release gate** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 763/763 tests (147 files), production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/external-provider checks were skipped.
- **Limits** Client field locks do not establish email delivery, reset-link/session behavior, or persisted Auth/RLS behavior. No database, hosted service, provider, production data, or secret was accessed.

## 2027-01-01 Keep calendar navigation within supported dates

- **Checkout** `main` at `f626d7256501531775e745407341f73989a36b9e`, matching `origin/main` before the change; `.serena/` was not accessed.
- **Focused test** `npm run test -- src/features/calendar/calendar-window.test.ts src/features/calendar/calendar-page-feedback.test.ts` passed 7/7 across two files.
- **Release gate** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 765/765 tests (147 files), production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/external-provider checks were skipped.
- **Limits** Boundary helper and page contract tests do not prove authenticated calendar queries or representative database behavior. No database, hosted service, provider, production data, or secret was accessed.

## 2027-01-01 Align icon cache-busting across app surfaces

- **Checkout** `main` at `4c6bbf0987f44d61ace5390b04e2b2c470bd24df`, matching `origin/main` before the change; `.serena/` was not accessed.
- **Asset/source review** The root `src/app/favicon.ico` and public 192/512 PNGs render the ATHLEAT pulse mark. Root metadata sets `applicationName` to ATHLEAT and points tab/Apple icons at ATHLEAT PNGs; the generated manifest uses the matching 192/512 files. No MLN icon or reference was found in app icon/manifest source or assets.
- **Focused tests** `npm run test -- src/app/manifest.test.ts src/app/root-layout.test.ts` passed 13/13. Manifest icon references now require `?v=2` and still verify each PNG's actual dimensions.
- **Release gate** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=athleat-ci-placeholder-key npm run verify:release` passed lint, typecheck, 766/766 tests (147 files), production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/external-provider checks were skipped.
- **Limits** Versioned metadata prompts refreshed asset requests, but a previously installed/browser-cached icon and deployed CDN state were not inspected. No hosted service, database, provider, production data, or secret was accessed.
## 2027-01-01 Review account export and seven-day deletion flow

| Check | Result |
| --- | --- |
| Checkout | Clean `main` at `8dc137abe3f47380f82e1a261f387040f6b21004`; `.serena/` was not accessed. |
| Focused tests | Export route/data, deletion actions/panel/availability, and migration contract passed 37/37 across six files. The cron route test was excluded and the route was never invoked. |
| Source review | Export is authenticated, owner-scoped, allowlisted, bounded, and private. Deletion requests use a seven-day deadline, cancellation checks the deadline, and the purge SQL removes restrictive workout/custom-exercise dependencies before deleting the Auth user. All migration user references inspected cascade on Auth-user deletion. No deterministic defect was found. |
| Runtime limits | No local disposable database was available. Purge schedule configuration was not inspected, and no hosted Supabase, production data, or secret was accessed. Source contracts do not prove an operational schedule or successful runtime purge. No application code changed, so `npm run verify:release` was not rerun. |
## 2027-01-01 Record purge scheduler gate and lock check-in saves

| Check | Result |
| --- | --- |
| Checkout | Continued on clean `main` at `e5603c6936a7fa760c77c16a37576caae41c1f8b`; `.serena/` was not accessed. |
| Scheduler configuration | Checked-in GitHub Actions runs only for pushes, pull requests, and manual dispatch; no checked-in production scheduler exists. The production runbook requires an owner to configure an hourly job and rehearse 401/200 synthetic responses before enabling it. No environment values or secrets were inspected and no hosted service was contacted. |
| Finding and fix | Check-in date, weight, optional measurements, and notes now disable during save to prevent post-submit edits from being discarded when success closes and resets the form. |
| Focused tests | Check-in component/action/schema suites passed 14/14 across three files. |
| `npm run verify:release` | Passed lint, typecheck, 767/767 tests across 148 files, production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/provider checks were skipped. The built-in local smoke probed the cron route: GET returned 405 and an unauthorized POST returned 401 without reaching its RPC. |
| Exact-SHA CI | GitHub Actions [run 53090700782](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53090700782) passed on `d96fa41af832c7245d3f7f0cb46c14f74d631d31`. |
| Limits | No database, hosted service, production data, or secret was accessed. A deployed deletion schedule and runtime Auth/RLS/RPC behavior remain unverified. |

## 2027-01-01 Lock workout schedule planning while saving

| Check | Result |
| --- | --- |
| Checkout | Continued from clean `main` at `0abe9b539a28fa548f611f1b10178779766bf94e`; `.serena/` was not accessed. |
| Focused tests | Training schedule component/action suites passed 14/14 across two files. The form renders disabled with pending true and enabled with pending false. |
| `npm run verify:release` | Passed lint, typecheck, 768/768 tests across 148 files, production build, runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/provider checks were skipped. Local cron smoke probes returned 405 for GET and 401 for unauthenticated POST; no purge RPC was reached. |
| Exact-SHA CI | GitHub Actions [run 53091842352](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53091842352) passed on `360f820e5930bec4f7d52a6360f12b3d7e734ba6`. |
| Limits | No hosted service, database, provider, production data, or secret was accessed. Authenticated scheduling and effective RLS remain unverified. |

## 2027-01-01 Exercise workout set completion races in disposable PostgreSQL

| Check | Result |
| --- | --- |
| Checkout | Continued on `main` at `474755cad1c1706d21de4885b020f1ffe24fd5b7`, matching `origin/main`; preserved pre-existing account-export edits and did not access `.serena/`. |
| PostgreSQL race test | `npm run verify:workout-set-races` passed against a fresh disposable PostgreSQL 17 container with `--network none`, no published port, synthetic users/workouts, and automatic container cleanup. It applied migrations `20261230110000` and `20261230120000` and passed concurrent update/delete/insert completion races, active writes, and account cascade. |
| Focused tests | Account-export and workout race migration contract tests passed 9/9 across two files. |
| `npm run verify:release` | Passed lint, typecheck, 769/769 tests across 148 files, production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/provider checks were skipped. |
| CI | GitHub Actions [run 53093944880](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53093944880) passed on `903c1868ded2c11cb2c529237ea610470e5d8391`, including both the race check and release verification. |
| Limits | The synthetic PostgreSQL schema validates trigger and row-lock behavior only. It does not prove the full Supabase migration ledger, Auth, RLS, PostgREST, or app integration. No hosted Supabase, production data, provider, or secret was accessed. |

## 2027-01-01 Smoke public authentication screens

| Check | Result |
| --- | --- |
| Checkout | Continued from clean `main` at `7f1c38a2a80e61750eba9b51fa4c745cf9440c4e`, matching `origin/main`; `.serena/` was not accessed. |
| Focused tests | Auth callback, redirect policy, and response-cookie forwarding passed 21/21 across three files. |
| Anonymous browser smoke | Existing headless Chromium rendered login, registration, and forgot-password at 320, 390, and 1440 px with one form each, expected headings, and no document/body horizontal overflow. Anonymous `/` redirected to `/login?next=%2F` at mobile and desktop widths. No app-origin console errors occurred. An injected Chrome extension logged metadata errors. No form was submitted. |
| Release verification | No application source changed, so `npm run verify:release` was not rerun locally. |
| Limits | No email, hosted Auth, provider, database, production data, or secret was accessed. Callback delivery, authenticated sessions, and effective Auth/RLS remain unverified. |

## 2027-01-01 Make PostgreSQL race-test readiness transactional

| Check | Result |
| --- | --- |
| Checkout | Continued on clean `main` at `8467e091ff04ab3a9afd6ae1c8f75e070b0a99e5`, matching `origin/main`; `.serena/` was not accessed. |
| CI failure | Exact-SHA GitHub Actions run `53094777207` and its same-SHA rerun failed at the race test. The delegated run-log inspection identified the first SQL command failing to connect to `/run/postgresql/.s.PGSQL.5432`; a one-time `pg_isready` check had allowed fixture setup to proceed. The log-download host is blocked from this environment. |
| Fix | Race test now retries an actual `select 1` over container loopback TCP before applying migrations or creating fixtures. |
| Disposable test | `node --check scripts/verify-workout-set-races.mjs` and `npm run verify:workout-set-races` passed locally against a disposable synthetic PostgreSQL container. |
| `npm run verify:release` | Passed lint, typecheck, 769/769 tests across 148 files, production build, runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/provider gates were skipped. |
| Exact-SHA CI | GitHub Actions [run 53095694311](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53095694311) passed on `b54ebd634bb28d7ca432bb94cbe871a372445396`, including the race test and release verification. |
| Limits | The PostgreSQL fixture does not validate the full Supabase migration ledger, Auth, RLS, PostgREST, or app integration. No hosted Supabase, production data, provider, or secret was accessed. |

## 2027-01-01 Reject stale workout routine edits

| Check | Result |
| --- | --- |
| Checkout | Continued from clean `main` at `7d11e09d5b0f94979c7fe4a035e6b8b372154070`, matching `origin/main`; `.serena/` was not accessed. |
| Finding and fix | Routine edits now carry the loaded `updated_at` through the client, validation, and `save_workout_routine` RPC. The SQL update checks ID, authenticated owner, and expected version before deleting/replacing child exercises. Stale edits return SQLSTATE `40001` and a refresh message. |
| Focused tests | Routine action, migration-contract, and form suites passed 30/30 across three files. |
| PostgreSQL test | `npm run verify:workout-set-races` passed against a disposable, network-disabled PostgreSQL container. It applied the new migration on a minimal synthetic schema and proved a current edit succeeds while a stale edit preserves the latest name/exercise plan. Existing update/delete/insert completion races and synthetic account cascade also passed. |
| `npm run verify:release` | Passed lint, typecheck, 772/772 tests across 148 files, production build, runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/provider gates were skipped. |
| Exact-SHA CI | GitHub Actions [run 53096810780](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53096810780) passed on `a330717eb6b4028623b4748243e6f0c152da0c00`, including the PostgreSQL migration check and full release verification. |
| Limits | No full Supabase migration chain, GoTrue/Auth, effective RLS, or PostgREST run was performed. No hosted Supabase, production data, provider, or secret was accessed. |

## 2027-01-01 Guard stale favorite portions

| Check | Result |
| --- | --- |
| Checkout | Started from clean `main` at `beb04870501eb33b6bf09a7f7fd50e6c5b210011`, matching `origin/main`; `.serena/` was not accessed. |
| Focused tests | Favorite action, loading, and migration-contract tests passed 14/14 across three files. |
| PostgreSQL test | `npm run verify:workout-set-races` passed in a disposable PostgreSQL 17 container using `--network none`, no published port, and synthetic users. The actual migration `20270101020000` passed current-version update and stale-version preservation checks. Routine version and workout-set race checks passed too. |
| `npm run verify:release` | Passed lint, typecheck, 775/775 tests across 148 files, production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/provider checks were skipped. |
| Exact-SHA CI | GitHub Actions [run 53098139576](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53098139576) passed on `ccdee98126707e5f188c7dbf34bf510155aa5020`, including the PostgreSQL check and release verification. |
| Limits | The PostgreSQL schema is minimal and does not establish full-chain migration, effective RLS, Auth/GoTrue, or PostgREST behavior. No hosted Supabase, production data, provider, or secret was accessed. |

## 2027-01-01 Reject stale workout schedule skip and restore actions

| Check | Result |
| --- | --- |
| Checkout | Continued on clean `main` at `1da2262e649a6e5fcc1fb7a4beb51312de242435`, matching `origin/main`; `.serena/` was not accessed. |
| Focused tests | Schedule action and component suites passed 15/15 across two files, including a stale restore request that must not update or revalidate. |
| `npm run verify:release` | Passed lint, typecheck, 776/776 tests across 148 files, production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/provider checks were skipped. |
| Exact-SHA CI | GitHub Actions [run 53098740675](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53098740675) passed on `22619880b27b57a924c5e0ba49dbcc14e103181b`, including the PostgreSQL race check and release verification. |
| Limits | Unit tests verify expected-state filtering; they do not establish effective RLS or authenticated schedule persistence. No database, hosted Supabase, production data, provider, or secret was accessed. |

## 2027-01-01 Protect workout exercises from completion races

| Check | Result |
| --- | --- |
| Checkout | Continued from clean `main` at `18f37bf4b86143020fdf896f3c3de21908902102`, matching `origin/main`; `.serena/` was not accessed. |
| Focused tests | New migration-contract tests passed 2/2. |
| PostgreSQL race test | `npm run verify:workout-set-races` passed in a network-disabled disposable PostgreSQL 17 container. The actual `20270101030000` migration rejected exercise deletion after a competing completion and preserved the exercise and both child sets. Existing set races, routine/favorite version checks, and synthetic account cascade passed. |
| `npm run verify:release` | Passed lint, typecheck, 778/778 tests across 149 files, production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/provider checks were skipped. |
| Exact-SHA CI | GitHub Actions [run 53099625390](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53099625390) passed on `54d52cef48c3db3af7fd33a2c0e4403ee4d71b78`, including the exercise/set PostgreSQL race check and release verification. |
| Limits | This targeted synthetic schema test does not prove full-chain migration, effective RLS, Auth/GoTrue, or PostgREST. No hosted Supabase, production data, provider, or secret was accessed. |

## 2027-01-01 Review Nutrition saved-meal and history logging

| Check | Result |
| --- | --- |
| Checkout | Continued from clean `main` at `090e2d7d99c88e8a175e152c92831d4bb0046630`, matching `origin/main`; `.serena/` was not accessed. |
| Source review | Saved recipe reads and history snapshots are owner-scoped; scaled snapshots are validated and inserted as a single batch. Target dates are validated against the profile timezone, with local-noon timestamps for past dates and a round-trip local-date check. Shared pending state disables the visible save, log, and remove controls. No deterministic defect was reproduced. |
| Duplicate/runtime limit | There is no persistent idempotency key for independent/replayed requests. The UI disables controls during pending, but authenticated browser/cross-tab duplicate behavior was not exercised. Save-from-history/history-copy source dates are limited by visible UI but lack an independent server `sourceDate <= today` check. |
| Verification limits | No code changed, so `npm run verify:release` was not rerun. No disposable Supabase/Auth stack was available. No hosted database, production data, provider, or secret was accessed. |

## 2027-01-01 Reject future source dates in saved-meal/history actions

| Check | Result |
| --- | --- |
| Checkout | Continued from clean `main` at `090e2d7d99c88e8a175e152c92831d4bb0046630`, matching `origin/main`; `.serena/` was not accessed. |
| Regression evidence | Before the fix, both future source-date cases returned success and proceeded through the mocked action. The updated action tests now reject save-from-history and history-copy future dates before querying logs. |
| Focused tests | Saved-meal actions, Nutrition availability, and saved-meal scaling passed 14/14 across three files. Positive history copy verifies owner/date/meal filters, one batch insert, and the expected `Asia/Manila` timestamp. |
| `npm run verify:release` | Passed lint, typecheck, 781/781 tests across 149 files, production build, disposable runner guards 4/4, and HTTP smoke 25/25. Live Supabase and authenticated browser/provider checks were skipped. |
| Exact-SHA CI | GitHub Actions [run 53101116868](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53101116868) passed on `8c9e6626afc43a2f251173c7864145b716cbba4a`, including release verification. |
| Duplicate/runtime limits | The installed Next.js guide documents sequential client dispatch of Server Actions, and the visible forms disable while pending. Independent/replayed requests are not persistently idempotent; authenticated cross-tab/runtime behavior was not tested. No database, hosted Supabase, production data, provider, or secret was accessed. |


## 2027-01-01 Review nutrition totals and meal scaling

| Check | Result |
| --- | --- |
| Checkout | Continued from clean `main` at `8c9e6626afc43a2f251173c7864145b716cbba4a`, matching `origin/main`; `.serena/` was not accessed. |
| Source review | Three-decimal nutrition rounding, basis-unit matching, null-vs-zero handling, partial-total markers, source-unit meal scaling, and range rejection are implemented and covered by existing domain/display tests. No deterministic defect was reproduced and no code changed. |
| Limits | The full release gate at this checkout passed 781/781 tests across 149 files. It does not prove persisted trigger totals or authenticated database behavior. No disposable full Supabase stack, hosted database, production data, provider, or secret was used. |

## 2027-01-01 Review meal-plan conversion and planner submissions

| Area | Result |
|---|---|
| Planner pending state | Source review confirmed the shared pending transition disables meal-plan controls during an action. Update and delete compare the signed-in owner's row with the displayed plan values. |
| Conversion and copy retries | Source review confirmed `log_meal_plan` claims an eligible plan and inserts its scaled food logs in one database transaction; day/week copies use owner-scoped RPCs and a unique copy identity. Existing action and migration contract tests cover the corresponding call and SQL contracts. No deterministic application defect was reproduced. |
| Runtime limits | Full migration-chain execution, effective RLS, and authenticated conversion concurrency remain unverified because local Supabase CLI/Auth is unavailable. Production purge scheduler ownership and operation also remain unresolved. No hosted database, production data, provider, or secret was accessed. No application source changed. |

## 2027-01-01 Review account export and deletion lifecycle

| Check | Result |
|---|---|
| Export scope and limits | Route authentication precedes data access; owner IDs come from the verified session. Dataset/table/provider and CSV-column allowlists, strict history date parsing, owner filters, ordered advancing cursors, abort propagation, 10,000-row/16 MiB caps, and spreadsheet-formula escaping are covered by source and tests. No defect was reproduced. |
| Deletion lifecycle | Source and migration contracts cover idempotent request creation, the seven-day deadline, owner cancellation strictly before `delete_after`, purge at/after the deadline, `FOR UPDATE SKIP LOCKED` batches of 50, foreign-key-safe cleanup, and service-role-only execution. Cron checks configured acknowledgement and server credentials, validates a bearer with constant-time comparison, and returns sanitized no-store responses. Tests used mocked credentials; no real cron request was sent. |
| Focused tests | Export loader/route, deletion actions/availability/panel, cron route, and migration contract suites passed 44/44 across seven files. |
| Runtime limits | `supabase` and `psql` are unavailable; Docker has no running containers; local port 54321 is closed. Effective RLS, exact deadline and rollback behavior, duplicate workers, authenticated export, scheduler operation, backup retention, and owner privacy decisions remain unresolved. No hosted database, production data, provider, or secret was accessed. No application source changed. |

## 2027-01-01 Review Progress period reports

| Check | Result |
|---|---|
| Source review | Previous complete local week and month use profile-timezone dates and half-open query bounds. Reports only include a goal effective by period start. Nutrition distinguishes missing values from zero; weight averages use distinct dates in edge windows; training metrics stay period-scoped and are converted to the selected unit. No deterministic source defect was reproduced. |
| Focused tests | `npm run test -- src/domain/progress/period-report.test.ts src/features/progress/data.test.ts src/features/progress/components/progress-dashboard.test.ts` passed 10/10 across three files. |
| Limits | No code changed; authenticated persisted behavior and browser rendering were not exercised in this review. No hosted database, production data, provider, or secret was accessed. |

## 2027-01-01 Review nutrition goal and target history

| Check | Result |
|---|---|
| Source review | Authenticated owner-scoped profile save normalizes canonical units and persists target provenance/calculation inputs through one RPC. SQL validates bounds, locks the profile and active history, and only creates new goal/target history when values change. Progress reports omit goals that were not effective at period start. No source defect was reproduced. |
| Focused tests | Profile action, target feedback/display, nutrition-target calculation, and Progress data suites passed 17/17 across five files. |
| Limits | RLS and concurrent authenticated history writes remain unverified without disposable local Supabase/Auth. No hosted database, production data, provider, or secret was accessed. No application source changed. |

## 2027-01-01 Review workout rest-timer persistence

| Check | Result |
|---|---|
| Source review | Per-workout session storage retains an absolute running deadline or bounded paused remainder. Damaged values fail closed, a memory fallback handles blocked storage, and expected-deadline comparison prevents an older interval from finishing a replacement timer. No source defect was reproduced. |
| Focused tests | Rest-timer store and domain suites passed 14/14 across two files, covering replacement safety, reload/store reinitialization, unavailable storage, and state/duration bounds. |
| Limits | Synthetic storage tests do not establish real background-tab timing behavior or authenticated workout persistence. No database, hosted service, production data, provider, or secret was accessed. No application source changed. |

## 2027-01-01 Controlled release-readiness closeout

| Gate | Status and evidence |
|---|---|
| Repository release baseline | **Passed.** Latest local `npm run verify:release` on app-code SHA `8c9e6626afc43a2f251173c7864145b716cbba4a`: lint, typecheck, 781 tests/149 files, production build, runner guards 4/4, HTTP smoke 25/25. Later commits through `335381b` changed reports only. This resolves the stale setup-report discrepancy against the actual checkout. |
| Exact-SHA CI | **Passed.** Run [53102474520](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/53102474520) on `335381b1312affc341639774562d62b6ded0963d` reports success, including the PostgreSQL race runner and release verification. Detailed log download returned 403; detailed counts are not attributed to that CI run. |
| Focused audit suites | **Passed, source/mocked scope.** Account export/deletion 44/44, Progress reports 10/10, profile target history 17/17, and rest-timer persistence 14/14. Workout set edit/reopen source check passed 53/53; that no-defect review did not change a release gate and was not added as a report checkpoint. |
| Targeted synthetic PostgreSQL | **Passed, limited scope.** Existing network-disabled PostgreSQL runner verifies selected workout set, exercise, routine, and favorite migration race/version paths. It is not the full current Supabase migration chain or effective RLS/Auth/PostgREST proof. |
| Full current migration/Auth/RLS | **Blocked.** No Supabase CLI or `psql`; Docker has no running containers; local port 54321 is closed. Do not install tooling or use the hosted project. |
| Hosted/deployment ownership | **Blocked.** Hosted schema and backup/restore reconciliation, Auth/SMTP/redirect configuration, operational account-deletion scheduler, provider backup retention, and privacy/terms/support/license/hosting decisions require owner/deployment evidence. |
| Production and physical-device checks | **Unattempted.** No deployment or production cron call occurred; real-device install/camera checks remain outstanding. |
| Release decision | **NO-GO for production release** until blocked required gates are resolved. No release workflow or local release check failed. No hosted database, production data, provider, or secret was accessed, and no credentials were read or copied. |
