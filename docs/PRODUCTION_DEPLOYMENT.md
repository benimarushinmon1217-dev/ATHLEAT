# Production deployment runbook

Release requires the gates in [Release readiness](RELEASE_READINESS.md). Production migration, credentials, deployment, traffic changes, and database restoration require explicit authorization for the intended environment.

## Before approval

1. Reconcile the reviewed files into the confirmed Git checkout. Record the commit, lockfile, deployment reference and previous working release.
2. On disposable stacks, verify fresh installation and upgrade with the same PostgreSQL major version as production. Run the two-user suite, the quota reset scenario, and signed-in browser journeys. Record the actual results for both stacks.
3. Review the production dependency audit and confirm that a database backup can be restored. Keep a previous release available and rehearse application rollback. Retain all new production writes if a release fails.

## Environment

| Setting | Where to configure it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public project URL for the matched build and runtime environment |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public key for that project. `NEXT_PUBLIC_SUPABASE_ANON_KEY` is the legacy alternative. |
| `USDA_FDC_API_KEY` | Optional server-only detail lookup for existing USDA-backed references; new searches do not use USDA |
| `OPEN_FOOD_FACTS_CONTACT_EMAIL` | Optional server-side contact identifier for Open Food Facts |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Optional server-side AI provider configuration. Enable only after quota and provider verification. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only credential required by the account deletion worker |
| `ATHLEAT_ACCOUNT_PURGE_SECRET` | Server-only bearer secret for the account deletion worker |
| `ATHLEAT_ACCOUNT_PURGE_SCHEDULED` | Keep `false` until scheduler delivery and the disposable rehearsal are verified |

Keep service-role keys out of the browser and release suites. Configure the Auth site origin and explicit callback URLs for the intended app. Keep `athleat_private` outside the exposed API schemas. The existing manifest and icons need to be served by the application origin. Verify installability over HTTPS separately.

## Account deletion schedule

After choosing a host, configure its scheduler to send `POST` to `/api/cron/account-deletions` hourly with `Authorization: Bearer <ATHLEAT_ACCOUNT_PURGE_SECRET>`. Keep the bearer secret and `SUPABASE_SERVICE_ROLE_KEY` in server-only secret storage.

1. Rehearse the scheduled request against a disposable stack with the worker enabled. Verify a wrong bearer returns `401` and a valid bearer returns `200` with the expected `deletedCount` for synthetic accounts.
2. In the intended environment, leave `ATHLEAT_ACCOUNT_PURGE_SCHEDULED=false` and confirm delivery in scheduler and application logs. The route returns `503` before checking the bearer while disabled. This confirms the method and destination when correlated with the application request log.
3. After approval, set `ATHLEAT_ACCOUNT_PURGE_SCHEDULED=true` and confirm the next scheduled request succeeds. Monitor for failures and a backlog. The seven-day recovery window is a minimum. Outages, failed runs, or more than 50 due accounts can extend permanent deletion beyond one schedule interval.

## Deployment after approval

1. Record the project identity, current migration history and backup reference. Review the ordered migrations against that history. An unknown or mismatched project stops the deployment.
2. Apply the reviewed additive migrations in repository order using the approved deployment mechanism. Compare the resulting schema and grants with the verified disposable environment before exposing features that depend on them.
3. Build the reviewed commit with the intended public environment values and the existing package lockfile. Start the new release with traffic withheld while health checks run.
4. Verify the login page, protected redirects, and manifest and icons. Check that anonymous export and AI requests are rejected. Check a designated release test account for signed-in navigation and read access. Exercise external providers only within their approved scope.
5. Shift traffic using the platform’s approved procedure. Monitor Auth errors, database failures, provider errors, and quota responses. Keep private records and credentials out of logs and release evidence.

## Recovery

If the application regresses, restore traffic to the previous working build and retain the database state. The pending changes are additive, but compatibility must be established in the upgrade rehearsal. For data integrity issues, stop the affected writes using the approved platform control, preserve evidence, and review recovery on a disposable copy. A production restore or destructive rollback needs explicit approval and a plan for writes after the backup.
