# Eight-day development roadmap

## Next acceptance gates

1. Re-run the signed-in dev/browser suite after the latest macro layout, React key, and request-boundary fixes. The earlier 189 route/theme/viewport sweep predates these changes; a local Supabase host health request timed out and the containers were stopped again.
2. Complete the remaining synthetic-account journeys: apply migration `20261206010000` to a disposable database and verify local rice/adobo logging, favorites, saved-meal snapshots, and exports alongside meal-plan copy/conversion, workout set completion, goal review, and date-ranged export. Use the existing [disposable database workflow](LOCAL_MIGRATION_VERIFICATION.md); never use production accounts/data for these checks.
3. Apply migration `20261206000000` to a fresh disposable stack and verify request, pre-deadline cancellation, deadline rejection, and purge end to end. A rolled-back synthetic upgrade rehearsal has verified the seven-day window, role grants, and FK-safe purge order. Keep account deletion requests disabled until a real scheduler is configured and verified in the target host.
4. Finish public launch material and decisions: privacy/terms content, exact public support contact, open-source license, and deployment environment. Follow [release readiness](RELEASE_READINESS.md) before production.
5. Leave physical camera, installation, and offline-write recovery checks for a real device; keep unsnapshotted historical workout data and the recorded calorie target unchanged.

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
