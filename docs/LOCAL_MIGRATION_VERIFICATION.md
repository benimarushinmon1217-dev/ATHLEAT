# Disposable Supabase verification

Use a fresh local stack with Docker, a working Supabase CLI, Node.js, and the repository dependencies installed. Use PostgreSQL 15 or later because the workout schedule uses column-specific `ON DELETE SET NULL`. The integration script accepts only `http://127.0.0.1:54321` and writes synthetic fixtures there.

## Migration chain

The chain starts with nine baseline migrations, followed by eleven pending migrations. Static review establishes dependencies and intended constraints. Live PostgreSQL execution remains a separate gate.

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

## Run on the disposable host

The current project config uses PostgreSQL 17 and disables email confirmation in local Auth for synthetic users. On December 27, 2026, CLI 3.5.0 started this stack and applied all 20 migration files. The standalone two-user integration test passed.

The user created `ATHLEAT_LocalSupabase_Inbound_Block` in elevated PowerShell. It blocks inbound TCP 54321–54324 on all profiles. The ATHLEAT stack is running with all 20 migrations applied. With `RemoteAddress Any`, Windows localhost connections time out as well. The unused analytics container was stopped because it publishes 54327 outside the block. Before authenticated tests or the upgrade rehearsal, update the existing rule's remote-address filter to exclude only loopback, verify 54321–54324 on `127.0.0.1`, then stop the current stack with volumes preserved before starting the separate baseline project.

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
$env:NEXT_PUBLIC_SUPABASE_URL = $status.API_URL
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = $localKey
$env:ATHLEAT_TEST_SUPABASE_URL = $status.API_URL
$env:ATHLEAT_TEST_SUPABASE_KEY = $localKey
$env:ATHLEAT_TEST_DISPOSABLE = '1'
node scripts/verify-release.mjs --live
```

Run the snippet in PowerShell 7 and close the shell once local browser and integration checks finish. Local startup applies migrations to a fresh database. The migration list should show versions through `20261205021000`. The integration script checks simultaneous day and week copies, target confirmation and version history, snapshot immutability, competing workout starts and finishes, and denied direct schedule linkage. For an upgrade rehearsal, use a separate sanitized disposable stack, apply its pending migrations with `npm exec @cli migration up --local --workdir $athleatRoot`, and compare historical record IDs and values before and after. Run each stack through the same loopback port in turn. The live runner exits as blocked before starting local stages when its prerequisites are missing. Run `node scripts/verify-release.mjs` for local gates alone.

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
