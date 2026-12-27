# Release readiness

ATHLEAT remains a release candidate. The latest source checks are recorded in [Testing report](TESTING_REPORT.md). Production sign-off still requires the authenticated checks and product/hosting decisions below.

| Priority | Gate | Evidence or next action |
| --- | --- | --- |
| Passed | Establish private source control and backup | Phase 08A verified the private repository, remote `main`, and a separate hash-verified backup. Development continues on `dev/release-verification`. [Workspace reconciliation](WORKSPACE_RECONCILIATION.md) |
| Passed | Check public responsive pages | Chromium passed sign-in, registration and password recovery pages at seven widths in all three themes on the latest build. |
| Passed for migrations 1–20 | Apply and upgrade the existing migration chain | The fresh local stack applied all 20 migrations through `20261205021000` and the two-user integration suite passed. A separate nine-migration synthetic baseline upgraded through those 20 versions; representative profile, nutrition, workout, set, and check-in rows survived. |
| Release blocker | Verify migration 21 on a fresh stack | `20261206000000_account_deletion.sql` was applied to the preserved disposable synthetic upgrade database. A rolled-back transaction verified the seven-day deadline, idempotence, cancellation boundary, role grants, and FK-safe purge. Apply all 21 migrations on a fresh disposable stack and extend live integration coverage before release. |
| Passed | Standard code checks | See the latest run in the testing report. Dashboard, Nutrition, Workouts, Progress, and Calendar build as dynamic routes without the earlier unstable-time prerender warning. |
| Release blocker | Verify the latest authenticated browser build | An earlier signed-in sweep passed 189 route/theme/viewport combinations and check-in, calendar, and export flows, before the latest macro, key, and request-boundary fixes. The latest authenticated dev run is unverified: local Supabase loopback health timed out, and the local test containers were stopped. The temporary firewall rule's removal is also unconfirmed. |
| Passed | Rehearse a representative upgrade migration | A separate disposable baseline preserved representative rows while upgrading from nine to all 20 migrations. The exact synthetic Auth fixture was removed. |
| High priority | Verify operational configuration and AI | Open Food Facts lookup was verified live; the latest `npm audit --omit=dev` found zero vulnerabilities. Production callbacks, session cookies, SMTP/recovery delivery, and OpenAI remain unverified; no local OpenAI key was configured. Local durable quota concurrency passed. |
| Implemented locally | Account deletion behavior | Typed confirmation, seven-day recovery, owner cancellation, a guarded cron route, and a service-role-only bounded purge RPC are present. Requests fail closed unless scheduler acknowledgement and both server credentials exist. See the internal [data map](PRIVACY_DATA_MAP.md); it is not public policy. |
| Release blocker | Verify production deletion operations and open-source setup | No production scheduler, migration, or purge credential is configured. Confirm provider backup retention, public support email, approved privacy/terms content, license, and hosting before release. Failed scheduler runs or more than 50 due accounts can extend deletion past one interval. |
| Non-blocking | Measure large-account queries | Confirm plans for owner-filtered export cursors and routine/custom-exercise FK lookups with representative cardinality before adding indexes. Exports stop with a 413 when the row or byte limit would be exceeded. |
| Future | Extended measurements and device testing | Additional circumference types, physical camera/install verification across platforms, and offline writes remain open. |

## Configuration and deploy order

Follow the [production runbook](PRODUCTION_DEPLOYMENT.md) after the release gates pass.

- Build using the public Supabase URL and publishable key for the matched environment. Match Auth redirect allowlists to the application origin. Keep provider keys and callback configuration in the environment. A hosted key or production migration requires the corresponding explicit approval.
- Apply the reviewed migration set, including `20261206000000_account_deletion.sql`, before enabling the app version that reads its table and RPCs. Keep `ATHLEAT_ACCOUNT_PURGE_SCHEDULED=false` until the external scheduler is configured and verified. Favorites, schedules, plans, routines, secondary-muscle history, and weekly copy also depend on their corresponding migrations. The AI endpoints fail closed if durable quota verification is unavailable.
- Keep `athleat_private` outside the Data API exposed schemas. Exercise the quota and role grants in the actual deployment configuration. SQL source review does not establish effective deployed grants.
- Prepare a backup and restoration procedure on the deployment platform. Keep the previous application build available. For a failed deployment, roll back application traffic to that build and retain newly written data. Rehearse any schema rollback on a disposable copy first. Dropping new tables or restoring an older snapshot can lose writes.

## Signed-in and responsive verification

The fresh migration chain, upgrade rehearsal, and local two-user integration passed. The local stack is stopped with volumes preserved. A later restart reported healthy containers, but a host request to `127.0.0.1:54321` timed out; authenticated verification of the latest source changes therefore remains open. Do not use production accounts or data for this check. Resolve local loopback connectivity or use a disposable hosted project, then run the authenticated browser suite with a synthetic account as described in the [migration guide](LOCAL_MIGRATION_VERIFICATION.md).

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
