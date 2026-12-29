# Development log

## 2026-12-29 private-data-safe PWA fallback

- Added a production-only root service-worker registration and static offline page for network navigation failures. The worker pre-caches only the data-free offline page, handles failed GET navigations, and leaves API and write requests untouched.
- The first production smoke run found the auth proxy redirecting `/offline.html` to login. Added exact public paths for the manifest, offline page, and worker, bypassing Supabase checks for those static assets only. Protected routes and API auth behavior remain covered by the smoke suite.
- Service-worker event tests verify the precache allowlist, offline navigation fallback, and pass-through behavior for writes, API-mode requests, and online navigations. The full release gate passed 515 tests across 100 files, build, disposable guards, and 16 HTTP smoke routes.
- Local Chromium verified service-worker installation, offline full-page fallback, static-only cache contents, and recovery after connectivity returned. The PWA still has no offline personal-data reads or writes; real HTTPS installation and physical-device verification remain open.

## 2026-12-29 reliability follow-up

- Workout progression fetches a 51st sentinel row to detect when its bounded 50-workout advice history omits older records. The UI now receives the incomplete-history flag, with a loader regression confirming details remain capped at 50.
- Failed or warning-bearing packaged-food requests restore the “Search packaged foods too” retry action without discarding local food results.
- Added a root route error boundary that presents a generic, accessible retry state and never renders server error details.
- Independent auth/account-deletion review found no additional local security or data-loss defect. Focused tests passed 9/9 for workout/error behavior and 16/16 for Nutrition; the full release gate passed lint, typecheck, 511 tests across 99 files, production build, 4/4 guards, and 14/14 HTTP smoke routes.
- Hosted Supabase, real provider, scheduler, email delivery, and owner-policy checks remain outside this verification. The error fallback was render-tested and built, but the process-isolated local browser probe could not connect to the app server.

## 2026-12-29 authenticated release follow-up

- Deferred the shared authenticated-user guard and profile-editor request-time reads behind the existing Suspense boundary, preserving redirects while avoiding unstable-time prerendering. Replaced locale-dependent report date-range formatting with two explicit dates and added a regression assertion.
- Expanded the authenticated local browser flow to cover second-query food search, four meal categories, mocked AI retry and save, bodyweight and loaded workout completion, and persisted Progress deltas. Expanded responsive coverage to eight widths and three themes. Added a migration integration assertion for a 16-set routine and materialized set numbering.
- Independent auth and end-to-end reviews found no blocking issue. Full lint, typecheck, and 508 tests across 98 files passed; the current `npm run verify:release` also passed the production build, 4/4 disposable guards, and 14/14 HTTP smoke routes. All 23 migrations and the two-user integration passed on loopback. The authenticated production-browser run passed 216 route/theme/viewport combinations, including the initial logged-food CSV assertion.
- Commit `fe70970` was fast-forwarded to local and GitHub `main`; hosted release verification run [52448559246](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52448559246) passed clean `npm ci` and `npm run verify:release`.
- The repeat-safe CSV assertion, including all three macro values, passed in the final authenticated production-browser E2E. Playwright resolved from the existing global CLI install and browser cache; no project dependency was added. The first attempt used no matching local signing key and failed at the mocked AI-save step; the corrected process-local fake key made the complete 216-case run pass without a code change or live provider call.
- Commit `e4d244e` was fast-forwarded to local and GitHub `main`; GitHub Actions run [52454902941](https://github.com/benimarushinmon1217-dev/ATHLEAT/actions/runs/52454902941) passed. CI does not execute the separate signed-in browser suite.
- No live provider or hosted data was used. The exact 12 test containers are stopped with volumes preserved, and the local Auth admin listing returned zero visual-fixture users. The temporary inbound firewall rule remains enabled with loopback excluded; removal returned `Access is denied` in this non-elevated session and needs elevated PowerShell. Ports 54321–54324, 3528, and 3530 have no listener.

## 2026-12-29 cross-review reliability fixes

- Fixed a timezone mismatch between Training and Progress. Analytics and the exercise progression chart now attribute a workout to its saved local date, and both Progress and AI context widen database timestamp bounds enough to retain workouts at timezone-shifted date boundaries.
- Prevented a rapid double activation from skipping an onboarding review step, added a polite step announcement, and hid primary destinations during setup.
- Made account-deletion availability require the same nonblank URL, schedule flag, secret, and service key as the worker; the cron route trims values consistently. Aligned local Supabase Auth's password minimum with the eight-character registration and recovery forms.
- Independent review covered the date boundaries, affected callers, UI state and auth/deletion configuration. `npm run verify:release` passed lint, typecheck, 492 tests across 96 files, production build, 4/4 disposable-runner guards, and 14/14 HTTP smoke checks. Live Supabase/browser/provider checks remain unrun.

## 2026-12-29 local history completeness and food selection

- Reused a shared paginated Supabase reader across Nutrition, Workouts, and Progress. Custom foods, one-day food logs, full 30-day discovery ranking, workout history, and workout child details now page in 500-row requests; parent IDs are batched by 100.
- Added a latest-request guard so a delayed provider detail response cannot replace a newer barcode, search, or custom-food selection.
- Focused suites passed 27/27. The full release runner passed lint, typecheck, 485 tests across 94 files, production build, 4/4 guard tests, and 14/14 HTTP smoke routes. Authenticated live journeys remain blocked by unavailable local Supabase services.

## 2026-12-29 Progress history pagination

- Paged user-scoped Progress collections in 500-row windows and batched workout child lookups by 100 IDs. Stable ID tie-breakers keep paged ordering consistent.
- Added a loader regression with 1,001 meal logs, 1,001 exercises, and 1,501 workout sets; all records contribute to the expected analytics totals.
- The focused Progress suite passed 4/4. The full release runner passed lint, typecheck, 481 tests across 94 files, build, 4/4 disposable-runner guards, and 14/14 HTTP smoke checks. Signed-in local database and browser journeys remain blocked by unavailable loopback services.

## 2026-12-29 common home-cooked food coverage

- Added recipe-qualified local matches for DOST-FNRI Tinolang Manok and Sinigang na Baboy sa Miso, preserving the source serving components and macros. Generic sinigang queries show the sourced pork recipe first; all-provider matches continue to avoid Open Food Facts requests.
- Added portion, macro, source, query-alias, and provider-avoidance regression checks. Source references: [Tinolang Manok](https://ddb.gov.ph/images/downloads/healthy_recipes_for_PWUDs.pdf#page=99) and [Sinigang na Baboy sa Miso](https://ddb.gov.ph/images/downloads/healthy_recipes_for_PWUDs.pdf#page=112).
- Focused food tests passed 11/11. `npm run verify:release` passed lint, typecheck, 480 tests across 94 files, production build, 4/4 guard checks, and 14/14 HTTP smoke checks. Authenticated browser and live provider checks remain pending because the local disposable stack is unavailable.
- Added the `npm run verify:release` alias for the existing local release runner. The README now describes local-first Philippine search without new USDA searches and links the complete disposable-local migration guide and production runbook instead of the obsolete partial dashboard sequence.

## 2026-12-28 local-first Filipino food search

- Added sourced DOST-FNRI portions for chicken adobo with egg and pork monggo. The monggo entry names its recipe's white kidney beans. The Nutrition screen now asks for all-provider search, so matching local references answer without an Open Food Facts request; unmatched searches and explicit Open Food Facts requests still use the provider. Local matches do not include packaged alternatives.
- Tests cover nutrient/portion snapshots, local-search request avoidance, and explicit provider behavior. Lint, typecheck, all 419 tests across 87 files, and production build passed.
- This reduces traffic for supported home-cooked foods, but it does not raise Open Food Facts' limit for distinct unmatched searches. Signed-in migration/database behavior was not exercised.

## 2026-12-28 Philippine home-cooked food references

- Added local, sourced matches for boiled white rice (PhilFCT Food ID A020) and the DOST-FNRI pork adobo with vegetables recipe. Search ranks a matching home-cooked reference first while keeping packaged matches available.
- Kept local results available if Open Food Facts is rate-limited. Local source IDs and attribution flow through meal logs, favorites, saved meals, progress, and account export. Added an additive source-allowlist migration.
- Lint, typecheck, all 417 tests across 87 files, and the production build passed. Signed-in database/browser verification remains pending; the migration was not applied to a database.

## 2026-12-28 meal and workout UI simplification

- Put the food search and repeat-log choices first, merged duplicate recent/frequent entries, removed the dense nutrition section shortcuts and provider quota explanation, and grouped barcode/description tools. AI meal estimation now opens on request.
- Put workout start and set logging first. Progress/history, schedule, and routine setup stay available through compact disclosure summaries; hash links still open schedule, routine, and barcode panels.
- Passed focused layout tests (11/11), lint, typecheck, 408 tests across 85 files, and production build. Browser inspection was unavailable because localhost and Supabase had no listeners; all checks used local code and fixtures.

## 2026-12-28 Philippines-local food search

- Disabled USDA for new text and AI-assisted food searches. Existing USDA-backed saved references remain readable for data compatibility.
- Added a bounded five-minute process cache for successful normalized Open Food Facts searches and a 60-second local cooldown after a rate-limit response. Search results no longer route every product thumbnail through Next's server image optimizer.
- The provider's documented cap remains 10 search requests per minute per IP. Caching reduces duplicate requests; it cannot raise the cap for distinct queries. Open Food Facts contact identification/API usage form requirements remain documented.
- Focused provider and nutrition-layout tests passed 23/23. Full lint, TypeScript, 405 tests across 84 files, and production build passed. No live provider request or authenticated database check was run.

## 2026-12-28 nutrition and training workflow verification

- Prevented a failed provider detail lookup from leaving the previously selected food available to log. Added regression coverage for search-to-detail wiring, quantity, meal category, selected local date, save feedback, and refresh after a successful save. These component checks verify source wiring; the repository has no installed DOM/browser interaction runner.
- Added coverage for the meal-interpretation 503 quota-unavailable path, confirming the OpenAI estimator is not called when durable quota storage cannot be checked. The screenshot's Open Food Facts 502 is provider-specific; `provider=all` can return partial results with HTTP 200.
- `finishWorkout` now reports the database's no-completed-set validation separately from a database failure and a missing active workout. Added action coverage for finish, set deletion, and exercise removal.
- Passed lint, TypeScript, 401 Vitest tests across 84 files, production build, and all 14 checks in `tests/integration/production-http-smoke.mjs`.
- Authenticated persistence and live provider checks remain blocked: localhost ports 3000 and 54321–54324 were unreachable, the hosted Supabase health request was unavailable, and no USDA or OpenAI key is configured. No hosted data or live provider was called.

## 2026-12-27 instant-navigation follow-up

- Added `src/app/(app)/loading.tsx` and explicit shared Suspense boundaries around request-time page content on Dashboard, Nutrition, Workouts, Progress, Calendar, and Settings. This keeps session-scoped data uncached while providing an immediate accessible fallback.
- Added a focused Suspense fallback test. Lint, typecheck, 389 Vitest tests across 84 files, and production build passed. Signed-in development-overlay verification remains open; the route-group fallback alone did not clear the user's Nutrition insight.

## 2026-12-27 account deletion foundation

- Added migration 21 for owner-scoped deletion requests, the seven-day recovery/cancel window, and a service-role-only purge RPC. The purge removes custom-exercise references in FK-safe order and claims at most 50 due accounts per call.
- Added a fail-closed settings flow and authenticated cron route. Requests stay unavailable until the operator has configured and verified an external scheduler and set both server-only credentials.
- Applied the migration only to the preserved disposable synthetic upgrade database. A rolled-back SQL scenario verified the exact deadline, idempotence, cancellation cutoff, role grants, and removal of synthetic linked workout/routine rows. No hosted database or production data was accessed.
- Fixed crafted Settings notice values that could resolve inherited object properties, and made the cancellation response neutral when a request is absent or expired.
- Passed lint, TypeScript, all 387 Vitest tests across 82 files, and production build. The new migration still needs a fresh-stack integration run. Authenticated browser verification remains open. Production scheduler, provider backup retention, public support/policy content, license, and hosting remain open.

## 2026-12-27 screenshot regression pass

- Fixed dashboard nutrition macro crowding by stacking calories and macros until the wide breakpoint. Added a focused breakpoint assertion. Gave meal planner and saved-meal panels distinct date-based React keys and added a regression assertion for matching dates.
- Moved each affected authenticated page's `connection()` call before Supabase auth/session reads. `npm run build` now classifies Dashboard, Nutrition, Workouts, Progress, and Calendar as dynamic without the reported unstable `Date.now()` prerender warning.
- Passed full lint, typecheck, 369 Vitest tests across 77 files, and production build. Authenticated dev-browser verification remains pending: the local Supabase host health request timed out after starting the preserved containers, which were stopped with volumes intact. No hosted data was accessed.

## 2026-12-27 Phase 08A continuation

- Started the local Docker engine and Supabase CLI 3.5.0 stack. All 20 migration versions matched through `20261205021000`. The synthetic two-user local integration script passed after its check-in fixture moved to the previous user-local date to avoid onboarding's baseline weight.
- Added a 16 KB streamed request limit to meal interpretation. The native check-in dialog stays mounted while closed so native close can restore focus. An explicit first/last-focusable Tab wrap handles Chromium's backward-tab behavior. Offline Chromium and the authenticated app passed focus entry, both wrap directions, Escape, and opener focus return.
- Passed lint, TypeScript, 367 Vitest tests, and the production build after the final dialog change. The full live runner passed three guard tests, 14 HTTP checks and the two-user Supabase integration. Public Chromium passed 63 latest-build combinations.
- The user updated the temporary inbound TCP block for ports 54321–54324 to exclude loopback source addresses. The authenticated browser suite passed 189 route/theme/viewport combinations plus check-in, calendar, and export flows. A prior body-progress overflow failure was a false positive from measuring document width with an intentionally scrollable table; the assertion now checks actual window movement.
- Upgraded a separate nine-migration synthetic baseline through all 20 migrations. Verified that representative profile, nutrition, workout, exercise, set, and check-in records retained their values. Deleted the exact synthetic Auth user and stopped the temporary containers with volumes preserved. The main local stack was also stopped with volumes preserved.
- All four test ports have no listeners. Removing the temporary firewall rule failed with Access Denied in this session; remove it from elevated PowerShell. Next remaining launch blockers include the `Date.now()` prerender log, OpenAI credentials, account deletion recovery and scheduled purge, owner contact/license, privacy/support content, and production hosting.

## Phase 08A infrastructure and release verification

- Backed up 308 files with verified hashes and a restricted ACL. Initialized Git, verified the private GitHub repository and its `main` ref, and created `dev/release-verification`.
- Prepared a pinned local-only Supabase configuration on PostgreSQL 17. Installed WSL 3.0.5.0 using Windows elevation. Windows servicing requires a restart before WSL2 and Docker can run. No local or hosted migrations were applied.
- Corrected the Open Food Facts v3.6 barcode adapter to use as-sold aggregate nutrition when the legacy nutrient object is empty. Added fixture coverage and confirmed found, missing and invalid barcodes on the Windows host. The production dependency audit reported zero advisories.
- Passed lint, TypeScript, 366 Vitest tests, three disposable-runner guard tests, the production build, 14 HTTP smoke checks and 63 public Chromium combinations. The migration, signed-in and AI release gates remain open.

## Phase 08 release verification

- Prepared a corrective migration to revoke direct schedule linkage and serialize the authenticated start under a consistent lock order. Extended the disposable suite for competing starts and finishes, target version confirmation, and owner-policy checks.
- Added disposable opt-in and loopback-only transport, a public-key guard, and explicit release stage results. Production smoke now identifies the failing route and reports its duration.
- Hardened account downloads against ambiguous filters, stalled pagination, and spreadsheet formula prefixes. Saved check-in dates govern dated weight CSVs.
- Corrected food-provider error classification and kept successful provider matches visible during partial failures.
- Added a non-overwriting workspace snapshot script and deployment and recovery instructions.

## Phase 07 release-readiness checkpoint

- Consolidated desktop and mobile navigation around the six core areas and moved Intelligence to Settings.
- Reordered the dashboard around the current local day’s logging and training actions. Plans and consumed records retain separate sections and unavailable states.
- Refined weekly meal planning and set-completion flows and split Progress into deep-linkable views.
- Added guided CSV date filters, bounded export responses, and visible retry feedback.
- Prepared the release readiness, workspace reconciliation, disposable database and optional browser workflows.

## Phase 05 continuation

- Added whole-day meal plan copying with conflict handling for repeat copies, preserving portions, categories and snapshots separately from consumed records.
- Added percentage-to-gram draft allocation and the latest 20 saved target versions in profile settings. Existing confirmation and target versioning remain the write path.
- Added exercise-level working-set detail and deterministic reports for the preceding complete local week or month.
- Prepared capture of secondary-muscle mappings on newly logged exercises. Progress keeps secondary exposure counts separate from primary load volume. Older unknown mappings stay unknown.

## Phase 05

- Added account favorites and dated saved-recipe meal plans with editable portions, planned nutrient totals, and atomic explicit conversion.
- Added weekly workout scheduling with rest days, dated repeats, transactional start and linked workout status. Added workout history search.
- Added a recorded-data maintenance estimate behind logging, weight stability, and user confirmation gates.
- Added a weekly/monthly calendar and dashboard links for planned and actual records. Mutation paths refresh relevant views.
- Added account JSON and history CSV downloads with server-side owner scope, no-store delivery, and spreadsheet formula protection.
- Reviewed the migration chain and expanded the disposable two-user verification workflow for favorites, scheduling, meal conversion, and existing quota checks.

## Phase 04

- Added bounded recent and frequent food discovery, ranked provider results, saved-meal filtering, and a deterministic description-to-search flow with explicit item confirmation.
- Added native barcode scanning with permission handling, teardown, duplicate suppression, and a manual path when detection is unavailable.
- Added timestamp-based same-tab rest restoration and four opt-in progression strategies that use comparable completed working sets and withhold advice on pain.
- Added data-gated weight trajectories and calorie-target review prompts. Goal review opens the existing settings workflow.
- Added 14 shared exercise seeds, dashboard shortcuts and routine names, and a shell network-status notice and keyboard skip link.
- Reviewed the Phase 03 SQL and expanded isolated integration scripts to cover recipe scaling, transaction rollback, concurrent routine starts and quota reset.

## Phase 03

- Added saved meal and routine persistence migrations and integrated their user flows into Nutrition and Workouts.
- Added completed-workout muscle exposure maps to Progress, plus meal counts and a recorded weight trend to the dashboard.
- Prepared a durable per-user AI quota migration. Added integration checks for synthetic auth users and concurrent quota consumption.
- Added a web app manifest and raster icons. The app continues to fetch private data while online.

## 2026-12-05

- Audited the provided workspace. Git metadata was absent. No branch or commit could be created.
- Corrected Intelligence weight context and weekly summary behavior. Expanded the workout pain guard and added regression coverage.
- Switched the root typography to system fonts to remove the compilation-time font fetch. Updated the mobile header and bottom spacing for themes and safe areas.
- Applied the existing process-local AI quota to meal interpretation and tested early rejection.
- Enabled historical provider and custom-food logging using the profile timezone.
- Added a seven-day weight trend distinct from raw recorded weight.
- Added previous-set references to active workout exercises using eligible completed workout history.
- Fixed the auth proxy sending anonymous API clients to the login page. The handlers retain their own authentication checks.
