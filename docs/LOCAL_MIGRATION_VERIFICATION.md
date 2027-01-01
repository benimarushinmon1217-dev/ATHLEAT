# Disposable Supabase verification

Use a fresh local stack with Docker, a working Supabase CLI, Node.js, and the repository dependencies installed. Use PostgreSQL 15 or later because the workout schedule uses column-specific `ON DELETE SET NULL`. The integration script accepts only `http://127.0.0.1:54321` and writes synthetic fixtures there.

## Migration chain

The current repository contains 33 migration files: nine baseline migrations and twenty-four follow-up migrations. On December 29, 2026, isolated PostgreSQL 17 loopback projects applied the then-current first 23 and 24 migrations; a separate seeded migration-20 project upgraded through migrations 21–23 while preserving representative records. A later SQL-only rehearsal applied all 27 files that existed at that time (through `20261229160000`) in order to a fresh, unexposed Supabase PostgreSQL 17.12.0.006 container. Catalog assertions confirmed the public-table/RLS shape, nutrition source and estimate columns, metric default, table grants, and active Auth signup trigger. That historical rehearsal did not include migrations `20261230100000`, `20261230110000`, `20261230120000`, `20270101010000`, `20270101020000`, or `20270101030000`; no full-chain database run covering the current 33 files is recorded. The SQL-only rehearsal also did not exercise the Supabase CLI migration ledger, GoTrue HTTP signup, browser flows, or the complete local Supabase stack. No hosted database was used.

| Baseline versions | Dependency and upgrade expectations |
| --- | --- |
| `20261106170000`, `20261106190000` | Profiles depend on Auth users. The signup trigger creates an owner row. Onboarding adds goals, targets and body measurements. The authenticated save RPC locks the owner profile and uses active-version uniqueness. |
| `20261106193000`, `20261106200000` | Food logs depend on owner identities and custom food snapshots. Estimated nutrition extends the log schema. Stored historical nutrient basis and quantities must survive an upgrade. |
| `20261106194000`, `20261106210000`, `20261106220000` | Workout tables establish owned sessions, exercises, sets and the active-session constraint. The reorder correction follows the original RPC. Load conversion takes an exclusive lock, preserves nulls, and records a marker to reject uncertain conversions. Compare existing loads and timestamps in the upgrade fixture. |
| `20261106221000`, `20261106230000` | The imperial preference change affects defaults. Weekly check-ins extend the existing measurement records with authenticated owner-scoped write RPCs. Compare older measurements and preferences after upgrade. |

| Version | Static review and expected behavior |
| --- | --- |
| `20261205010000` | Saved meals depend on Auth ownership. Owner RLS and the date/index ordering support private recipe snapshots. JSON array bounds are enforced in SQL and ingredient shape is validated by the application. Existing food logs remain intact. |
| `20261205011000` | Routines depend on the exercise catalog, workouts, and pound-denominated loads. Composite foreign keys keep custom exercises and parent routines on the same account. Invoker RPCs save or start routines atomically, and the existing active-workout constraint guards competing starts. |
| `20261205012000` | The quota depends on Auth identity. A private table stores one row per user and consumes attempts through an atomic conflict update. Its private definer derives identity from the caller. The public wrapper is an authenticated invoker with no user-ID parameter. |
| `20261205013000` | The exercise catalog seed depends on the existing catalog. Its slug conflict action preserves existing definitions and historical snapshots. |
| `20261205014000` | Favorites enforce owner RLS and a composite owner/provider identity. The custom-food foreign key includes owner identity. |
| `20261205015000` | A schedule row references the same owner's routine and workout. Starting locks the schedule row, starts a real routine, and links it in one transaction. Routine and workout deletion retain the schedule entry and clear its reference. |
| `20261205016000` | Plans keep recipe ingredient snapshots apart from consumed food logs. The conversion RPC claims an eligible plan and inserts scaled records in the same transaction. Food-log constraints and triggers still validate the resulting records. |
| `20261205017000` | Day copying adds nullable copy identity. An owner-scoped invoker copies source snapshots and skips existing copies of the same source on the destination date. Consumed logs are outside this operation. |
| `20261205018000` | The snapshot column starts null for existing workout exercises. Invoker triggers capture catalog attribution on new exercises and guard stored values against edits. No historical backfill runs. |
| `20261205020000` | A single authenticated invoker wraps seven scoped day copies in a transaction. The day-copy uniqueness rule protects repeated destination copies. |
| `20261205021000` | Revokes direct schedule link updates. A private function derives the signed-in owner, locks the routine before the plan, rechecks eligibility, and finishes startup and linkage atomically. The public RPC signature is unchanged. |
| `20261206000000` | Adds an owner-readable deletion request with a seven-day deadline, authenticated request/cancel RPCs, and a service-role-only purge RPC. The purge claims at most 50 due requests and deletes routine/workout/custom-exercise dependents before the Auth user. |
| `20261206010000` | Allows the `local` provider in food-log and favorite constraints so sourced Philippine references can be saved with their nutrient snapshots. Existing rows are not rewritten. |
| `20261229001000` | Widens the routine exercise `set_count` constraint from 1–10 to the existing application contract of 1–16. Existing rows remain valid. The disposable integration saved a 16-set routine and verified materialized set numbers 1–16. |
| `20261229130000` | Revokes default and API-role `EXECUTE` grants on the Auth signup trigger function. It does not replace the trigger or change user data. The SQL contract test passed, and the fresh 24-migration disposable run confirmed Auth signup still works after the grant change. |
| `20261229140000`, `20261229150000` | Add four child-side indexes for composite foreign keys and set `profiles.preferred_units` to metric for new profiles. The second migration changes only the column default; existing preferences are preserved. Both passed in the historical 27-file SQL-only disposable rehearsal; new-profile behavior was checked by catalog default, not Auth signup. |
| `20261230100000` | Restricts direct updates and deletes of workout sets to sets whose parent workout is still in progress. The following migration adds parent-row locking to close the race with workout completion. |
| `20261230110000` | Adds a trigger that locks the parent workout before checking active status, rejects set owner/exercise-link changes, and preserves nested cascade deletion. Source-contract tests pass, but concurrent update/delete versus completion still needs an already available disposable local Supabase database with synthetic accounts. |
| `20261230120000` | Replaces the workout-set trigger to lock the parent for inserts as well as updates/deletes. Static contracts cover the insert branch; the disposable integration scenario includes concurrent insert/finish requests plus a sequential post-completion insert rejection. The REST race smoke does not establish exact commit order; runtime verification still needs an already available disposable local Supabase database with synthetic accounts. |
| `20270101010000` | Replaces the routine-save RPC with an expected-`updated_at` parameter. Routine edits now compare the displayed version in the owner-scoped parent update before replacing child exercises; a stale edit raises SQLSTATE `40001`. The actual migration passed against a minimal disposable PostgreSQL schema with synthetic users, including current-version save and stale-version preservation checks. This does not establish full-chain migration, RLS, or PostgREST behavior. |
| `20270101020000` | Adds a trigger-maintained `updated_at` version to favorites. Existing favorite updates and removals compare the version loaded by the client; the actual migration passed in the network-disabled synthetic PostgreSQL runner for current-version update and stale-version preservation. This does not establish full-chain migration, RLS, or PostgREST behavior. |
| `20270101030000` | Locks the parent workout before allowing exercise-row inserts, updates, or deletes and rejects writes after completion. Nested deletes from parent/Auth cascades remain allowed. The actual migration passed a network-disabled synthetic PostgreSQL test with exercise deletion racing completion; rejected deletion preserved the exercise and child sets. This does not establish full-chain migration or effective RLS. |

## Run on the disposable host

The local project config uses PostgreSQL 17 and disables email confirmation for synthetic users. Supabase CLI 3.5.0 applied the first 24 migrations to a fresh, uniquely named loopback project on December 29, 2026. The guarded two-user integration passed Auth signup, targets, local food, meal copying and conversion, workout scheduling, record isolation, concurrent quota checks, and the account-deletion lifecycle. The December 29 SQL-only run applied the then-current 27 repository migrations in order to a fresh container using the Supabase PostgreSQL image. Assertions confirmed 18 public app tables with RLS, local and estimated nutrition schema, the metric default, intended client grants, and the active Auth signup trigger. Migrations `20261230100000`, `20261230110000`, and `20261230120000` were added after that run and have not been exercised as part of the full current chain. The historical run did not provide GoTrue, CLI migration-history, authenticated HTTP, or browser coverage. The earlier 23-migration project also verified a 150 g PhilFCT rice dinner, scaled nutrient snapshot, local source attribution, favorite persistence, cross-user isolation, and saving a routine with 16 sets whose materialized set numbers are 1–16. No hosted database was used.

The original representative upgrade rehearsal used a separate nine-migration baseline and upgraded through migration 20 (`20261205021000`), preserving profile, target, food, workout, exercise, set, and check-in data. On December 29, a second unique project with only migrations 1–20 was seeded with a synthetic account and those representative records. Pinned CLI 3.5.0 applied migrations 21–23. Pre/post snapshots of the profile, active goal and target, USDA food log, routine and routine exercise, in-progress workout and exercise, ten sets, and check-in measurements were deeply equal. Migration 21's seven-day request/cancel flow passed without purge; migration 22 accepted a local food log and favorite while preserving the USDA row; migration 23 accepted a 16-set routine while preserving the ten-set row. The project was stopped without `--no-backup`, so its volume remains for inspection. No hosted database or production data was used.

The temporary `ATHLEAT_LocalSupabase_Inbound_Block` firewall rule is now absent. No listeners are present on the local app or Supabase test ports; Docker API access is denied and no Supabase CLI is available in the current shell. The earlier authenticated production-browser run passed 216 route/theme/viewport combinations across eight widths and three themes, including meal, workout, Progress, and date-bounded nutrition CSV checks. The `athleat-upgrade-v20-f97bc8c` project volume was preserved. No hosted data was used.

The December 29 fresh project used a unique config and project ID under ignored `supabase/.temp/athleat-fresh-verify`; it did not replace the repository's default local project config or touch hosted data. The synthetic database volume was retained for inspection.

The later 23-migration project used its own ignored local config under `supabase/.temp/athleat-verify-1229b`. Its 12 containers are stopped with volumes preserved. After the authenticated browser run, its local Auth admin listing was checked for the exact `athleat-visual-<UUID>@example.com` fixture pattern and returned zero matches. Other integration-test Auth accounts were not assessed by that lookup.

The earlier upgrade fixture's profile timezone, 2,290-calorie target, 430-calorie food snapshot, in-progress workout, exercise snapshot, 125.25 lb set, and December 26 check-in were present after upgrade. Its exact synthetic Auth user was deleted and its profile cascade verified. No hosted database or production data was accessed.

```powershell
wsl --status
$docker = Join-Path $env:ProgramFiles 'Docker/Docker/resources/bin/docker.exe'
& $docker desktop start --timeout 45
& $docker version --format '{{.Server.Version}}'
if ($LASTEXITCODE -ne 0) { throw 'Docker server is unavailable.' }

$athleatRoot = (Get-Location).Path
$cli = @('--yes', '--package=supabase@3.5.0', '--', 'supabase')
$startOutput = npm exec @cli start --workdir $athleatRoot --agent no 2>&1
if ($LASTEXITCODE -ne 0) { throw 'The local Supabase stack failed to start. Inspect the captured output privately.' }
npm exec @cli migration list --local --workdir $athleatRoot
if ($LASTEXITCODE -ne 0) { throw 'The local migration list is unavailable.' }

$statusJson = npm exec @cli status --output json --workdir $athleatRoot 2>$null
if ($LASTEXITCODE -ne 0) { throw 'The local Supabase status is unavailable.' }
$status = $statusJson | ConvertFrom-Json
$localKey = $status.PUBLISHABLE_KEY ?? $status.ANON_KEY
if ($status.API_URL -ne 'http://127.0.0.1:54321' -or -not $localKey) {
    throw 'Expected a loopback API URL and a local public key.'
}
if (-not $status.SERVICE_ROLE_KEY) { throw 'The local CLI did not return a service-role key.' }
$env:NEXT_PUBLIC_SUPABASE_URL = $status.API_URL
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = $localKey
$env:ATHLEAT_TEST_SUPABASE_URL = $status.API_URL
$env:ATHLEAT_TEST_SUPABASE_KEY = $localKey
$env:ATHLEAT_TEST_SUPABASE_SERVICE_KEY = $status.SERVICE_ROLE_KEY
$env:ATHLEAT_TEST_DISPOSABLE = '1'
node scripts/verify-release.mjs --live
```

Run the snippet in PowerShell 7 against a disposable project and close the shell once local browser and integration checks finish. It reads the local CLI service-role JWT into process memory without printing it; never copy a hosted service key into these test variables. The December 29 run used a unique temporary Supabase config and project ID rather than the repository's default local project; the generic snippet below is not itself a fresh-project isolation recipe. After applying the current chain, a fresh local migration list should show all 33 repository versions through `20270101030000`. The existing SQL-only catalog rehearsal covered only the 27 migrations through `20261229160000`; the current full CLI migration run, Auth/RLS/PostgREST coverage, and authenticated integration remain blocked because no Supabase CLI or local Supabase stack is available in this Cloud environment. The network-disabled PostgreSQL container test separately validates workout-set races plus the routine and favorite version migrations and workout-exercise completion race against synthetic schemas. The broader integration script checks simultaneous day and week copies, target confirmation and version history, snapshot immutability, competing workout starts and finishes, denied direct schedule linkage, local PhilFCT food logging/favorite persistence with second-user isolation, and the account-deletion request/cancel/re-request/purge lifecycle. It refuses to run the deletion lifecycle without the explicit loopback disposable opt-in and a local `service_role` JWT. Before purge it refuses to continue if any unrelated deletion request is already due. Unit coverage checks CSV serialization and owner filtering. The final authenticated production-browser E2E passed the repeat-safe, date-bounded CSV assertion with a spoofed user ID, four logged local-food rows, and checked macros. This verifies the authenticated local API response, not a production download. For an upgrade rehearsal, use a separate sanitized disposable stack, apply pending migrations with `npm exec @cli migration up --local --workdir $athleatRoot`, and compare historical record IDs and values before and after. Run each stack through the same loopback port in turn. The live runner exits as blocked before starting local stages when its prerequisites are missing. Run `node scripts/verify-release.mjs` for local gates alone.

To check quota reset, use `psql` with credentials for the disposable local database. The following uses the usual local database port. Verify the port with the local stack configuration first.

```powershell
psql -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 -c "update athleat_private.ai_quota_settings set window_seconds = 15 where singleton"
$env:ATHLEAT_TEST_QUOTA_WINDOW_SECONDS = '15'
node tests/integration/supabase-phase03.mjs
psql -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 -c "update athleat_private.ai_quota_settings set window_seconds = 600 where singleton"
Remove-Item Env:ATHLEAT_TEST_QUOTA_WINDOW_SECONDS
```

With the short window, the script checks concurrent exhaustion and verifies that a new attempt succeeds after the reported reset. Fixtures remain in the disposable stack for inspection.

## Troubleshooting

- If port 54321 refuses the connection, start the local stack and check `supabase status`. The integration script rejects hosted URLs.
- If signup succeeds but login fails, confirm that local email confirmation is disabled, then rerun for new synthetic users.
- If PostgREST reports a missing table or RPC, check the applied migration list before retrying. Calendar, favorites, scheduling, and plan behavior depend on the corresponding schema.
- If browser loopback times out while the production HTTP script passes, start the app from the same host that runs the browser with `npm run start -- --hostname 127.0.0.1 --port 3528`. Use disposable credentials for the authenticated paths.
- Use [the Supabase local CLI guide](https://supabase.com/docs/guides/local-development/cli/getting-started) for an authorized host's prerequisites.

## Workout set completion race check

`npm run verify:workout-set-races` starts a fresh `postgres:17-alpine` container with a generated name, `--network none`, no host port, and a fixed synthetic-only password. It applies `20261230110000_protect_completed_workout_set_races.sql`, attaches the trigger as the preceding migration would, exercises completion races for update and delete, then applies `20261230120000_protect_workout_set_insert_races.sql` and exercises active insert plus an insert/completion race. It verifies rejected changes preserve data, active changes work, current routine and favorite versions update, stale versions preserve the latest data, a child-exercise deletion racing completion is rejected without losing its exercise or sets, and deleting a synthetic Auth user cascades to its workout data. A `finally` cleanup removes only the generated container name.

This check passed in the Cloud workspace on 2027-01-01. CI runs it on the isolated GitHub Actions runner before `npm run verify:release`. It validates PostgreSQL trigger and row-lock behavior against a minimal synthetic schema, not the full Supabase migration ledger, Auth/GoTrue, RLS, PostgREST, or application integration. Continue to use a separate disposable local Supabase stack for those checks; never point this test at a hosted or production database.
