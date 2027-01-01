# Eight-day development roadmap

## Next acceptance gates

1. Reconcile the hosted database before applying migrations. The connected project has no recorded migration versions, only the 11 core public app tables, none of the seven later repository tables, and no tables in `athleat_private`; food/workout tables contain records. Capture the complete public/private schema and effective grants, verify a backup/restore path, compare it with the full local migration chain on a disposable copy, and prepare an ordered alignment plan. Do not replay the local migration set blindly.
2. Complete the remaining authenticated browser journeys—meal-plan copy/conversion, set editing/reopening, rest-timer refresh, target review, and reports—using the [disposable database workflow](LOCAL_MIGRATION_VERIFICATION.md); never use hosted accounts or data for fixtures. The earlier signed-in run passed 216 route/theme/viewport combinations, query replacement, local pork adobo ranking, all four meal categories, mocked AI retry/save, workout completion, Progress updates, and session-scoped nutrition export.
3. **Passed locally:** all 24 migrations and the two-user integration, including signup after the trigger-grant migration, passed on a fresh PostgreSQL 17 loopback project. A seeded migration-20 baseline upgraded through 21–23 with representative records preserved. Keep hosted deletion requests disabled until the target schema and real scheduler are verified.
4. **Migration verification:** the 27 files present at the December 29 SQL rehearsal passed ordered execution and catalog assertions in a fresh unexposed Supabase PostgreSQL 17.12 container, including the metric new-profile default. The repository now has 33 migrations, including workout-set protections `20261230100000`, `20261230110000`, and `20261230120000`, routine stale-write protection `20270101010000`, favorite stale-write protection `20270101020000`, and exercise-completion race protection `20270101030000`; the full current chain and CLI-backed two-user/Auth integration after migration 24 remain open. The hosted mixed schema still requires protected backup/restore and additive alignment rehearsal.
5. Verify hosted Auth settings, redirect URLs, SMTP/recovery delivery, and the production deletion scheduler when the deployment configuration is known.
6. Finish launch decisions and material: privacy/terms content, public support contact, open-source license, and deployment environment. Follow [release readiness](RELEASE_READINESS.md) before production.
7. Verify HTTPS installation, camera permission, and the static offline navigation fallback on a real device.

The day-by-day table below records the original sprint ordering. Use the acceptance gates above as the current remaining-work list.

| Day | Priority and acceptance criteria |
| --- | --- |
| 1 | Restore the Git checkout, reconcile the local checkpoint, and green the standard checks before adding schema. Verify reproducible production compilation and Intelligence error handling. |
| 2 | Validate security in a disposable database. Apply the complete migration sequence and verify anonymous denial, two-user isolation, scoped RPCs, callback and recovery paths, and profile creation. |
| 3 | Complete reliable nutrition logging. Verify same-day and historical paths, DST and timezone, signed estimates, verified natural-language matches, duplicate prevention, and a manual barcode fallback. |
| 4 | Verify the implemented owner-scoped saved meals and routines against disposable data. Test persistence, portion scaling, transaction rollback, duplication, reordering, and starting a routine while a session is active. |
| 5 | Deepen training and progress. Check previous sets, training volume, records, and weight trends against known datasets before adding conservative suggestions or body maps. |
| 6 | Integrate dashboard, onboarding, and sustainable consistency metrics. Handle empty datasets, insufficient history, goal revision, and unit changes. |
| 7 | Verify mobile, tablet, and desktop in all three themes. Exercise camera permissions, touch operations, navigation, safe areas, keyboard access, and network errors. |
| 8 | Verify release workflows, account preferences, export, and confirmation-driven deletion in an isolated environment. Verify the hosted scheduler before enabling requests, then record test/build status and outstanding production approvals. |

Local database quota boundaries and parallel consumption are verified. Live AI and production deployment remain gated on credentials, host configuration, and approval.
