# Release readiness

ATHLEAT remains a release candidate. The local checks exercise compilation, selected behavior and unauthenticated production HTTP responses. Production sign-off requires the database and signed-in checks below.

| Priority | Gate | Evidence or next action |
| --- | --- | --- |
| Release blocker | Confirm the intended Git history and prepare a reviewed changeset | This folder lacks Git metadata. Compare the two directories before staging or merging. [Workspace reconciliation](WORKSPACE_RECONCILIATION.md) |
| Release blocker | Verify the migration chain on fresh and representative upgraded disposable databases | Eleven pending migrations through scheduled workout linkage protection remain unapplied. Run the loopback suite, inspect schema/version parity, and check historical records. [Migration guide](LOCAL_MIGRATION_VERIFICATION.md) |
| Release blocker | Verify signed-in production journeys and isolation | Exercise onboarding, food logging, weekly plan copying, workout scheduling and completion, reporting, target history and export with two synthetic users. Confirm browser journeys and database tests independently. |
| High priority | Resolve operational configuration and check dependencies | Test the deployment callback origins, cookie and session handling, provider connectivity, and AI quota exhaustion and reset. Run `npm audit --omit=dev` on an authorized network and review the findings before release. No current registry audit was established here. |
| Release blocker | Verify the schedule linkage correction | The new migration revokes direct authenticated writes to the workout link and moves the transaction into a private owner-checking function with consistent lock order. Confirm reject, valid start, concurrent start, and rollback on disposable SQL before release. |
| Non-blocking | Measure large-account queries | Confirm plans for owner-filtered export cursors and routine/custom-exercise FK lookups with representative cardinality before adding indexes. Exports stop with a 413 when the row or byte limit would be exceeded. |
| Future | Extended measurements and device testing | Additional circumference types, physical camera/install verification across platforms, and offline writes remain open. |

## Configuration and deploy order

Follow the [production runbook](PRODUCTION_DEPLOYMENT.md) after the release gates pass.

- Build using the public Supabase URL and publishable key for the matched environment. Match Auth redirect allowlists to the application origin. Keep provider keys and callback configuration in the environment. A hosted key or production migration requires the corresponding explicit approval.
- Apply the reviewed migration set before enabling the app version that reads the new tables and RPCs. Favorites, schedules, plans and routine data require their tables. Secondary-muscle history consumes the new snapshot column when available. New deployments need the copy-week RPC before enabling weekly copy. The AI endpoints fail closed if durable quota verification is unavailable.
- Keep `athleat_private` outside the Data API exposed schemas. Exercise the quota and role grants in the actual deployment configuration. SQL source review does not establish effective deployed grants.
- Prepare a backup and restoration procedure on the deployment platform. Keep the previous application build available. For a failed deployment, roll back application traffic to that build and retain newly written data. Rehearse any schema rollback on a disposable copy first. Dropping new tables or restoring an older snapshot can lose writes.

## Signed-in and responsive verification

On the disposable host, configure the app build with the loopback Supabase URL and publishable key. Run the release checks before starting the server for a browser pass.

```powershell
$env:ATHLEAT_TEST_DISPOSABLE = '1'
node scripts/verify-release.mjs --live
npm run start -- --hostname 127.0.0.1 --port 3528
```

For optional Chromium verification, prepare Playwright in a separate approved tooling directory. This avoids changing ATHLEAT dependencies.

```powershell
$browserTools = Join-Path $env:TEMP 'athleat-browser-tools'
npm install --prefix $browserTools playwright
& (Join-Path $browserTools 'node_modules/.bin/playwright.cmd') install chromium
$env:ATHLEAT_PLAYWRIGHT_ROOT = $browserTools
$env:ATHLEAT_VISUAL_URL = 'http://127.0.0.1:3528'
node tests/e2e/responsive-local.mjs
```

Provide `ATHLEAT_VISUAL_EMAIL` and `ATHLEAT_VISUAL_PASSWORD` through the local environment for an onboarded synthetic `@example.com` user to include authenticated routes. The suite checks seven viewport widths and all three themes. It tests overflow, redirects, visible navigation and active state. The signed-in run also checks mobile Calendar navigation and the weight export response. Enable `ATHLEAT_VISUAL_SCREENSHOTS=1` only for synthetic fixtures to capture images under the ignored `test-results` directory.

Complete the manual journey with the same fixture. Log and edit food, copy and convert a plan, start a scheduled workout, complete and reopen a set, refresh during a rest timer, record a weight check-in, change a confirmed target, and open reports. Repeat with the second account to verify isolation and check recovery with blocked providers and interrupted network. Record behavior, viewport, theme and browser version. Physical camera and installation need a real device.
