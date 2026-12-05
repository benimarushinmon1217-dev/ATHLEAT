# Known issues

- The supplied directory has no Git metadata. The base revision, unrelated changes, review diff, and commits cannot be verified.
- Live Supabase policy isolation, recovery email, provider calls, and multi-device settings have no verified results here.
- Updated AI routes require the quota migration and fail closed while the quota cannot be checked. Atomic consumption has not been exercised on a live database.
- Workout recommendation phrase matching is a guard for common wording. Broader behavior requires evaluation.
- The browser suite is prepared but authenticated responsive results, physical camera, installation and reconnect remain unverified.
- Open feature gaps include search history, direct recipe editing, reusable daily plans and scheduling, expanded body measurements, RPE/RIR, historical secondary-muscle snapshots, and offline recovery.
- Browser traffic and a separate shell could not reach a production listener that reported ready on loopback. The same-process HTTP smoke passed, which is consistent with execution-boundary isolation. The exact browser network policy remains unverified.
- Eleven migrations are prepared and unapplied. The schedule-linkage correction still needs live privilege, startup, rollback and concurrency checks. Weekly copy, schedules, favorites and plans require the matching schema. Downloads fail explicitly over 10,000 rows or 16 MiB. [Disposable Supabase verification](LOCAL_MIGRATION_VERIFICATION.md)
