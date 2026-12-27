# Known issues

- The local Supabase stack was stopped after validation. Docker Desktop inbound rules allow network access on all ports over Private and Public profiles. The user approved a scoped port restriction, but adding it requires an elevated Windows session. The first attempt returned `Access is denied`, and no rule was added.
- Live local two-user RLS, schedule, RPC and quota concurrency checks passed. Deployed grants, recovery email, multi-device settings and OpenAI remain unverified. Public Open Food Facts barcode lookup passed live.
- Updated AI routes require the quota migration and fail closed while the quota cannot be checked. Local atomic quota consumption and concurrency passed. Provider credentials and OpenAI behavior remain unverified.
- Workout recommendation phrase matching is a guard for common wording. Broader behavior requires evaluation.
- Public responsive browser checks passed. Authenticated browser flows, physical camera, installation and reconnect remain unverified.
- The progress check-in dialog has a native keyboard interaction update in the worktree. Its authenticated Playwright assertions are not run yet.
- Open feature gaps include search history, direct recipe editing, reusable daily plans and scheduling, expanded body measurements, RPE/RIR, historical secondary-muscle snapshots, and offline recovery.
- The 20 migration versions match the local database. A separate upgraded-database rehearsal remains open. The local integration suite verified schedule startup, linkage protection and concurrent workout starts. Weekly copy, schedules, favorites and plans are available on the local schema. Downloads fail explicitly over 10,000 rows or 16 MiB. [Disposable Supabase verification](LOCAL_MIGRATION_VERIFICATION.md)
- The app has no public privacy, terms, support/contact or account-deletion experience. Product approval is needed for policy text, retention and deletion behavior.
