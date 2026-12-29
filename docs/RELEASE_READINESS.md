# Release readiness

ATHLEAT remains a release candidate. The latest local source, database, and authenticated browser checks are recorded in [Testing report](TESTING_REPORT.md). Production sign-off still requires the hosted operational checks and product/hosting decisions below.

| Priority | Gate | Evidence or next action |
| --- | --- | --- |
| Passed | Establish source control and backup | Verified code commit `7ba09f8` is on local and GitHub `main`, fast-forwarded from a dedicated branch. Phase 08A separately verified a hash-checked workspace backup. `.serena/` remains untracked and excluded. [Workspace reconciliation](WORKSPACE_RECONCILIATION.md) |
| Historical pass; dashboard recheck pending | Check public responsive pages | Chromium previously passed sign-in, registration and password recovery at seven widths in all three themes. The latest dashboard macro layout has static markup coverage, but signed-in 1280px/1440px visual verification remains pending because the local Supabase/Docker stack is unavailable. |
| Passed on migration 1–22 | Apply the verified migration baseline | A fresh isolated Supabase CLI 3.5.0 project applied migrations 1–22. The two-user integration suite verified local PhilFCT meal logging/favorites, meal-plan and workout paths, isolation and quota behavior; the guarded deletion lifecycle also passed. The earlier nine-to-20 migration upgrade rehearsal preserved representative synthetic records. |
| Not verified | Apply migration 23 and verify 16-set routines | `20261229001000_workout_routine_set_count_range.sql` widens the existing database check to the UI/schema limit of 16. Static contract tests pass; apply it on the disposable stack and verify saving and starting a 16-set routine before relying on that range. |
| Passed | Standard code checks | Latest `npm run verify:release` passed lint, TypeScript, 505 tests across 98 files, production build, four disposable-runner guard tests and 14/14 local production-build HTTP smoke checks. Live Supabase and authenticated browser/provider checks were skipped. The last successful dependency audit reported zero advisories; a current recheck could not resolve `registry.npmjs.org`, and no dependencies changed. Dashboard, Nutrition, Workouts, Progress, and Calendar build as dynamic routes without the unstable-time prerender warning. |
| Hosted run passed; branch protection not enabled | Hosted continuous integration and main branch gate | `.github/workflows/ci.yml` runs the local release gate on pull requests, pushes to `main`, and manual dispatch using read-only permission and a standard `ubuntu-24.04` runner. The GitHub Actions runs for `7ba09f8` (run `52431669671`) and `5e16c81` (run `52430344680`) passed after the earlier runs for `01da3f6`, `8fae162`, `4531f74`, `c49e51a`, and `c27403b`. No secrets, cache, or artifacts are configured. `main` remains unprotected; no branch-protection settings were changed. |
| Passed with one open journey | Verify authenticated browser and export | An earlier signed-in run passed 189 route/theme/viewport combinations at seven widths and three themes, plus check-in dialog focus, Calendar navigation, and a weight CSV export response check. Meal/workout persistence and deletion lifecycle are covered by synthetic integration; local PhilFCT export units pass. The browser harness now also checks account JSON identity and profile scope while ignoring a supplied `userId`, but that extension has not yet been rerun against the disposable stack. Live logged-food export and external provider calls remain unverified. Docker is unavailable; the temporary firewall rule could not be recreated in this session (Windows Access Denied). |
| Passed through migration 20 | Rehearse a representative upgrade migration | A separate disposable baseline preserved representative rows while upgrading from nine to 20 migrations. Migrations 21 and 22 passed on a fresh project, but a representative upgrade through those two migrations has not been rehearsed. The exact synthetic Auth fixture was removed from the earlier upgrade test. |
| High priority | Verify operational configuration and AI | Local Supabase Auth enforces the eight-character password minimum used by the app forms. Hosted password/email-confirmation settings, callback URLs, SMTP/recovery delivery, scheduler operation and OpenAI remain unverified; no local OpenAI key was configured. |
| Implemented locally | Account deletion behavior | Typed confirmation, seven-day recovery, owner cancellation, a guarded cron route, and a service-role-only bounded purge RPC are present. The synthetic request/cancel/expiry/purge lifecycle passed on the disposable loopback project. Requests fail closed unless the app Supabase configuration, URL, scheduler acknowledgement, and server credentials are present. See the internal [data map](PRIVACY_DATA_MAP.md); it is not public policy. |
| Release blocker | Verify production operations and open-source setup | A production scheduler, hosted callbacks, and SMTP/recovery delivery are not configured or verified. Confirm provider backup retention, public support email, approved privacy/terms content, license, and hosting before release. Failed scheduler runs or more than 50 due accounts can extend deletion past one interval. |
| Non-blocking | Measure large-account queries | Confirm plans for owner-filtered export cursors and routine/custom-exercise FK lookups with representative cardinality before adding indexes. Exports stop with a 413 when the row or byte limit would be exceeded. |
| Future | Extended measurements and device testing | Additional circumference types, physical camera/install verification across platforms, and offline writes remain open. |

## Configuration and deploy order

Follow the [production runbook](PRODUCTION_DEPLOYMENT.md) after the release gates pass.

- Build using the public Supabase URL and publishable key for the matched environment. Match Auth redirect allowlists to the application origin. Keep provider keys and callback configuration in the environment. A hosted key or production migration requires the corresponding explicit approval.
- Apply the reviewed migration set, including `20261206000000_account_deletion.sql` and `20261229001000_workout_routine_set_count_range.sql`, before enabling the app version that reads its table and RPCs or accepts 11–16 routine sets. Keep `ATHLEAT_ACCOUNT_PURGE_SCHEDULED=false` until the external scheduler is configured and verified. Favorites, schedules, plans, routines, secondary-muscle history, and weekly copy also depend on their corresponding migrations. The AI endpoints fail closed if durable quota verification is unavailable.
- Keep `athleat_private` outside the Data API exposed schemas. Exercise the quota and role grants in the actual deployment configuration. SQL source review does not establish effective deployed grants.
- Prepare a backup and restoration procedure on the deployment platform. Keep the previous application build available. For a failed deployment, roll back application traffic to that build and retain newly written data. Rehearse any schema rollback on a disposable copy first. Dropping new tables or restoring an older snapshot can lose writes.

## Signed-in and responsive verification

The migration 1–22 fresh chain, local two-user integration, earlier authenticated browser run, and synthetic account-deletion lifecycle passed. Migration 23, the 16-set routine journey, and the browser harness's newer account JSON identity/profile assertion remain pending. The stack was last recorded stopped with its volume preserved; ports 54321–54324 and 3528 had no listener. An upgrade rehearsal through migrations 21–22, external provider calls, hosted callbacks, SMTP/recovery delivery, and production scheduler operation remain open. No hosted project or production data was used; continue with synthetic local fixtures as described in the [migration guide](LOCAL_MIGRATION_VERIFICATION.md).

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

Provide `ATHLEAT_VISUAL_EMAIL` and `ATHLEAT_VISUAL_PASSWORD` through the local environment for an onboarded synthetic `@example.com` user to include authenticated routes. The suite checks seven viewport widths and all three themes. It tests overflow, redirects, visible navigation and active state. The signed-in run also checks mobile Calendar navigation and the weight export response. Enable `ATHLEAT_VISUAL_SCREENSHOTS=1` only for synthetic fixtures to capture images under the ignored `test-results` directory.

Complete the manual journey with the same fixture. Log and edit food, copy and convert a plan, start a scheduled workout, complete and reopen a set, refresh during a rest timer, record a weight check-in, change a confirmed target, and open reports. Repeat with the second account to verify isolation and check recovery with blocked providers and interrupted network. Record behavior, viewport, theme and browser version. Physical camera and installation need a real device.
