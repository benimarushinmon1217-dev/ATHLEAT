# Release readiness

ATHLEAT remains a release candidate. The local checks exercise compilation, selected behavior and unauthenticated production HTTP responses. Production sign-off requires the database and signed-in checks below.

| Priority | Gate | Evidence or next action |
| --- | --- | --- |
| Passed | Establish private source control and backup | Phase 08A verified the private repository, remote `main`, and a separate hash-verified backup. Development continues on `dev/release-verification`. [Workspace reconciliation](WORKSPACE_RECONCILIATION.md) |
| Passed | Check public responsive pages | Chromium passed sign-in, registration and password recovery pages at seven widths in all three themes on the latest build. |
| Passed | Apply the current migration chain and verify two-user database behavior | A local stack applied all 20 migrations. The standalone synthetic two-user integration suite passed, including RLS isolation, schedule concurrency, RPC behavior, target history and quota concurrency. |
| Release blocker | Verify authenticated browser journeys | The updated check-in keyboard test and existing signed-in route, calendar and export checks need an authenticated browser run. The user approved a temporary inbound block for Supabase ports, but Windows requires an elevated session and the first command returned `Access is denied`. The local stack remains stopped. See [migration verification](LOCAL_MIGRATION_VERIFICATION.md). |
| Release blocker | Rehearse a representative upgrade migration | A separate disposable baseline database and historical record comparison have not been run. |
| High priority | Verify operational configuration and AI | Open Food Facts lookup was verified live. The latest production dependency audit reported zero advisories. Deployment callbacks, session cookies and OpenAI remain unverified. Local durable quota concurrency passed. |
| Release blocker | Resolve launch policy and support content | The app has no public privacy, terms, support/contact, or user account deletion experience. Approved policy language, retention rules, support contact details and deletion behavior need product-owner decisions before release. |
| Non-blocking | Measure large-account queries | Confirm plans for owner-filtered export cursors and routine/custom-exercise FK lookups with representative cardinality before adding indexes. Exports stop with a 413 when the row or byte limit would be exceeded. |
| Future | Extended measurements and device testing | Additional circumference types, physical camera/install verification across platforms, and offline writes remain open. |

## Configuration and deploy order

Follow the [production runbook](PRODUCTION_DEPLOYMENT.md) after the release gates pass.

- Build using the public Supabase URL and publishable key for the matched environment. Match Auth redirect allowlists to the application origin. Keep provider keys and callback configuration in the environment. A hosted key or production migration requires the corresponding explicit approval.
- Apply the reviewed migration set before enabling the app version that reads the new tables and RPCs. Favorites, schedules, plans and routine data require their tables. Secondary-muscle history consumes the new snapshot column when available. New deployments need the copy-week RPC before enabling weekly copy. The AI endpoints fail closed if durable quota verification is unavailable.
- Keep `athleat_private` outside the Data API exposed schemas. Exercise the quota and role grants in the actual deployment configuration. SQL source review does not establish effective deployed grants.
- Prepare a backup and restoration procedure on the deployment platform. Keep the previous application build available. For a failed deployment, roll back application traffic to that build and retain newly written data. Rehearse any schema rollback on a disposable copy first. Dropping new tables or restoring an older snapshot can lose writes.

## Signed-in and responsive verification

The fresh migration chain and local two-user integration passed. The local stack is stopped because the Docker Desktop inbound rules expose its published ports to network interfaces. Confirm safe host firewall handling before restarting it for authenticated browser tests. Then configure the app build with the local Supabase URL and publishable key using the [migration guide](LOCAL_MIGRATION_VERIFICATION.md).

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
