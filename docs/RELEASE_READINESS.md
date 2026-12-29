# Release readiness

ATHLEAT remains a release candidate. The latest local source, database, and authenticated browser checks are recorded in [Testing report](TESTING_REPORT.md). Production sign-off still requires the hosted operational checks and product/hosting decisions below.

| Priority | Gate | Evidence or next action |
| --- | --- | --- |
| Passed | Establish source control and backup | Current checkpoint commit `1defe0d` is on local and GitHub `main`; GitHub Actions run [52464794031](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52464794031) passed. Phase 08A separately verified a hash-checked workspace backup. `.serena/` remains untracked and excluded. [Workspace reconciliation](WORKSPACE_RECONCILIATION.md) |
| Passed locally | Check responsive and authenticated pages | The signed-in production browser passed 216 route/theme/viewport combinations across eight widths and three themes. Dashboard screenshots at 1280px and 1440px had no horizontal overflow or macro overlap. |
| Passed on migrations 1–23 | Apply the verified migration baseline | A fresh isolated Supabase CLI 3.5.0 loopback project applied all 23 migrations. Two-user integration verified local PhilFCT meal logging/favorites, plans, workouts, isolation, quota behavior, the deletion lifecycle, and 16-set routine persistence with set numbers 1–16. The earlier nine-to-20 migration upgrade rehearsal preserved representative synthetic records. |
| Passed locally | Apply migration 23 and verify 16-set persistence | `20261229001000_workout_routine_set_count_range.sql` was applied to the disposable project. Integration saved a 16-set routine and asserted materialized set numbers 1–16. This is a database integration check, not a claim of a 16-set browser workout. |
| Passed locally and on GitHub | Standard code checks | The latest local `npm run verify:release` passed lint, typecheck, 515 tests across 100 files, production build, 4/4 disposable-runner guards, and 16/16 local production HTTP smoke routes. GitHub Actions run [52464794031](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52464794031) passed on checkpoint commit `1defe0d`. A current dependency audit could not resolve `registry.npmjs.org`; no dependencies changed. |
| Passed locally | Prevent misleading progression suggestions on capped history | The loader requests 51 completed workouts, limits advice detail loading to 50, and sets the existing incomplete-history warning when a sentinel row proves older history was omitted. A focused 51-workout regression passed. |
| Passed locally | Recover visibly from route/server rendering errors | The root route error boundary renders an accessible generic retry state and does not expose the server error message. Its component test and production build passed; the live paused-Supabase browser scenario remains unverified. |
| Passed locally | Keep packaged food lookup retryable after provider failure | Provider warning/error paths restore the retry action while retaining local results; focused Nutrition tests passed. Live provider behavior remains unverified. |
| Passed locally | Provide a data-free offline navigation fallback | Production-only registration pre-caches only `/offline.html`; failed GET navigations can use it. Local Chromium verified offline navigation, only the static page in Cache Storage, and recovery after connectivity returned. API requests, writes, authenticated route responses, and private data are not cached. Auth-proxy asset exceptions are exact-path only. HTTPS-host installation and physical-device behavior remain open. |
| Hosted run passed; branch protection not enabled | Hosted continuous integration and main branch gate | `.github/workflows/ci.yml` runs the local release gate on pull requests, pushes to `main`, and manual dispatch using read-only permission and a standard `ubuntu-24.04` runner. Run [52464794031](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52464794031) passed for `1defe0d`. No secrets, cache, or artifacts are configured. `main` remains unprotected; no branch-protection settings were changed. |
| Passed locally | Verify authenticated browser journeys and nutrition export | The final authenticated run passed 216 route/theme/viewport combinations. It switched the food query and confirmed top-ranked local pork adobo, logged all four meal categories, requested a date-bounded nutrition CSV while spoofing `userId`, and verified exactly one added session-owned row per meal type with the expected local-food macros. It also exercised mocked AI failure/retry/save and verified workout completion plus persisted Progress deltas. Playwright resolved from the existing global CLI install and browser cache; no project dependency was added. Live provider behavior remains unverified. |
| Passed through migration 20 | Rehearse a representative upgrade migration | A separate disposable baseline preserved representative rows while upgrading from nine to 20 migrations. Migrations 21 and 22 passed on a fresh project, but a representative upgrade through those two migrations has not been rehearsed. The exact synthetic Auth fixture was removed from the earlier upgrade test. |
| High priority | Verify operational configuration and AI | Local Supabase Auth enforces the eight-character password minimum used by the app forms. Hosted password/email-confirmation settings, callback URLs, SMTP/recovery delivery, scheduler operation and OpenAI remain unverified; no local OpenAI key was configured. |
| Implemented locally | Account deletion behavior | Typed confirmation, seven-day recovery, owner cancellation, a guarded cron route, and a service-role-only bounded purge RPC are present. The synthetic request/cancel/expiry/purge lifecycle passed on the disposable loopback project. Requests fail closed unless the app Supabase configuration, URL, scheduler acknowledgement, and server credentials are present. See the internal [data map](PRIVACY_DATA_MAP.md); it is not public policy. |
| Release blocker | Verify production operations and open-source setup | The GitHub repository is public but has no license file or license metadata; the owner must select an open-source license before reuse rights are granted. A production scheduler, hosted callbacks, and SMTP/recovery delivery are not configured or verified. Confirm provider backup retention, public support email, approved privacy/terms content, and hosting before release. Failed scheduler runs or more than 50 due accounts can extend deletion past one interval. |
| Non-blocking | Measure large-account queries | Confirm plans for owner-filtered export cursors and routine/custom-exercise FK lookups with representative cardinality before adding indexes. Exports stop with a 413 when the row or byte limit would be exceeded. |
| Future | Extended measurements and device testing | Additional circumference types, physical camera/HTTPS installation checks, and offline personal-data reads or writes remain open. |

## Configuration and deploy order

Follow the [production runbook](PRODUCTION_DEPLOYMENT.md) after the release gates pass.

- Build using the public Supabase URL and publishable key for the matched environment. Match Auth redirect allowlists to the application origin. Keep provider keys and callback configuration in the environment. A hosted key or production migration requires the corresponding explicit approval.
- Apply the reviewed migration set, including `20261206000000_account_deletion.sql` and `20261229001000_workout_routine_set_count_range.sql`, before enabling the app version that reads its table and RPCs or accepts 11–16 routine sets. Keep `ATHLEAT_ACCOUNT_PURGE_SCHEDULED=false` until the external scheduler is configured and verified. Favorites, schedules, plans, routines, secondary-muscle history, and weekly copy also depend on their corresponding migrations. The AI endpoints fail closed if durable quota verification is unavailable.
- Keep `athleat_private` outside the Data API exposed schemas. Exercise the quota and role grants in the actual deployment configuration. SQL source review does not establish effective deployed grants.
- Prepare a backup and restoration procedure on the deployment platform. Keep the previous application build available. For a failed deployment, roll back application traffic to that build and retain newly written data. Rehearse any schema rollback on a disposable copy first. Dropping new tables or restoring an older snapshot can lose writes.

## Signed-in and responsive verification

All 23 fresh migrations, local two-user integration, the 16-set routine persistence check, and the final authenticated browser run passed. The final repeat-safe nutrition CSV assertion verified one additional session-owned row per meal type with local source and macros. The 12 dedicated test containers are stopped with volumes preserved and ports 54321–54324, 3528, and 3530 have no listener. `ATHLEAT_LocalSupabase_Inbound_Block` remains enabled for inbound TCP 54321–54324 with loopback excluded; removal returned `Access is denied` and requires elevated PowerShell. The local Auth admin listing contained no visual-test fixture accounts. An upgrade rehearsal through migrations 21–23, external provider calls, hosted callbacks, SMTP/recovery delivery, and production scheduler operation remain open. No hosted project or production data was used; continue with synthetic local fixtures as described in the [migration guide](LOCAL_MIGRATION_VERIFICATION.md).

For the public static offline fallback, build the app and set `ATHLEAT_PLAYWRIGHT_ROOT` to an existing Playwright package root. Run `node tests/e2e/pwa-offline-local.mjs`. The script starts and stops a local production server, uses a synthetic loopback Supabase configuration, and verifies installation, navigation while offline, static-only cache contents, and recovery. It does not test authenticated offline content or writes.

```powershell
$env:ATHLEAT_TEST_DISPOSABLE = '1'
node scripts/verify-release.mjs --live
npm run start -- --hostname 127.0.0.1 --port 3528
```

For optional Chromium verification, prepare Playwright in a separate approved tooling directory. This avoids changing ATHLEAT dependencies.

```powershell
$browserTools = Join-Path $env:TEMP 'athleat-browser-tools'
npm install --prefix $browserTools playwright@1.65.2
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $browserTools 'browsers'
& (Join-Path $browserTools 'node_modules/.bin/playwright.cmd') install chromium --only-shell
$env:ATHLEAT_PLAYWRIGHT_ROOT = $browserTools
$env:ATHLEAT_VISUAL_URL = 'http://127.0.0.1:3528'
node tests/e2e/responsive-local.mjs
```

Provide `ATHLEAT_VISUAL_EMAIL` and `ATHLEAT_VISUAL_PASSWORD` through the local environment for an onboarded synthetic `@example.com` user to include authenticated routes. The suite checks eight viewport widths and all three themes. It tests overflow, redirects, visible navigation and active state. The signed-in run additionally covers four meal categories, query replacement and local ranking, a date-bounded nutrition CSV response with a spoofed user ID, mocked meal-estimate error/success/save, workout completion and Progress values, mobile Calendar navigation, and the weight export response. Enable `ATHLEAT_VISUAL_SCREENSHOTS=1` only for synthetic fixtures to capture images under the ignored `test-results` directory.

Complete the manual journey with the same fixture. Log and edit food, copy and convert a plan, start a scheduled workout, complete and reopen a set, refresh during a rest timer, record a weight check-in, change a confirmed target, and open reports. Repeat with the second account to verify isolation and check recovery with blocked providers and interrupted network. Record behavior, viewport, theme and browser version. Physical camera and installation need a real device.
