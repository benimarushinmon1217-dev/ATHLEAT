# Eight-day development roadmap

## Next acceptance gates

1. The signed-in production browser suite passed 216 route/theme/viewport combinations, including search replacement, local pork adobo ranking, all four meal categories, mocked AI retry/save, workout completion, Progress updates, and session-scoped nutrition export. Complete the remaining synthetic-account journeys—meal-plan copy/conversion, set editing/reopening, rest-timer refresh, target review, and reports—using the [disposable database workflow](LOCAL_MIGRATION_VERIFICATION.md); never use production accounts or data.
2. Migrations 1–23 and the synthetic account-deletion lifecycle passed on a fresh disposable stack. A separate seeded migration-20 baseline upgraded through 21–23 with representative data preserved; request/cancel, local food and favorite, and 16-set checks passed. Keep deletion requests disabled until a real scheduler is configured and verified on the target host.
3. Verify hosted Auth settings, redirect URLs, SMTP/recovery delivery, and the production deletion scheduler when the hosting configuration is available.
4. Finish public launch material and decisions: privacy/terms content, exact public support contact, open-source license, and deployment environment. Follow [release readiness](RELEASE_READINESS.md) before production.
5. Verify HTTPS installation, camera permission, and the static offline navigation fallback on a real device.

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
