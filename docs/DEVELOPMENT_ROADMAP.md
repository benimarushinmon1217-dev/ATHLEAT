# Eight-day development roadmap

## Next acceptance gates

1. Re-run the signed-in browser suite after the latest food-search cancellation and thumbnail fallback. Verify the meal, workout, and Progress journeys at representative mobile/desktop widths and themes; the previous 189 route/theme/viewport sweep predates these changes.
2. Verify the logged local PhilFCT food through the authenticated export route against the disposable database, and confirm the second synthetic user cannot see it. The unit path now checks its owner filter and CSV contents. Then complete the remaining visible export, set-completion, timer, goal-review, and date-range journeys using the [disposable database workflow](LOCAL_MIGRATION_VERIFICATION.md); never use production accounts or data.
3. Migrations 1–22 and the synthetic account-deletion request/cancel/re-request/purge lifecycle have passed on a fresh disposable stack. Migration 23 widens routine exercise sets to the existing 1–16 UI/schema range; its static contract passes, but apply it using the [disposable workflow](LOCAL_MIGRATION_VERIFICATION.md) and verify a 16-set save/start. Rehearse an upgrade through migrations 21–22 on a separate preserved synthetic baseline. Keep deletion requests disabled until a real scheduler is configured and verified on the target host.
4. Finish public launch material and decisions: privacy/terms content, exact public support contact, open-source license, and deployment environment. Follow [release readiness](RELEASE_READINESS.md) before production.
5. Verify installation and the static offline navigation fallback on a real HTTPS device. Offline personal-data reads and writes remain out of scope until privacy and synchronization behavior is reviewed; keep unsnapshotted historical workout data and the recorded calorie target unchanged.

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
