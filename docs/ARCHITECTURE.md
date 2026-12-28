# Architecture

ATHLEAT uses Next.js 16.4.5 App Router, React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Supabase SSR, Zod, and Vitest. The Next.js configuration enables Cache Components and partial prefetching. The root layout uses system fonts and shared design tokens.

- `src/app/(app)` contains dashboard, nutrition, training, progress, onboarding, Intelligence, and settings pages. `src/app/(auth)` contains unauthenticated pages.
- `src/proxy.ts` refreshes Supabase sessions and redirects pages based on claims. API handlers perform their own identity checks and return JSON authentication errors. Server reads and writes use authenticated identity and Supabase RLS. `src/app/auth/callback` exchanges the authorization code and validates the internal destination.
- `src/features` owns UI, validation, data queries, and server actions. `src/domain` holds calculations. `src/services` wraps external providers. Provider credentials stay server-side.
- Versioned SQL migrations establish profiles, goals, daily targets, measurements, foods, workouts, check-ins, saved meals, routines, and AI quotas. Food records and saved meals retain nutrient and provenance snapshots. Workout sets store external load in pounds, with conversion at input and display boundaries.
- Nutrition resolves known local Philippines references first for all-provider searches, avoiding an external request for those matches. Unmatched text searches use Open Food Facts; API requests that explicitly select Open Food Facts and barcode lookups remain provider-backed. Local entries retain PhilFCT/DOST-FNRI attribution through logs, favorites, exports, and saved meals. New USDA searches stay disabled; optional AI estimates require review. The meal estimate and Intelligence handlers share a per-user database quota through an authenticated RPC. Quota configuration and state live in the non-exposed `athleat_private` schema. Intelligence summaries derive from user-scoped records.
- Progress operates over saved observations. The seven-day chart averages the latest weigh-in per recorded local day within the selected range and keeps raw observations separate.
- Active workout exercise cards can show completed sets from the latest eligible prior workout in loaded history, matched by shared or custom exercise identity.
- Workout routines have owner-scoped ordered exercise rows. Starting a routine snapshots its plan into an active workout transactionally. Progress muscle maps use recorded primary-muscle snapshots.
- Account deletion uses an owner-readable request table and authenticated request/cancel RPCs with a seven-day deadline. A guarded server route calls the service-role-only purge RPC; each call claims at most 50 due accounts and removes workout/routine references before deleting the Auth user. The UI and action both fail closed until scheduler acknowledgement and server credentials are configured.
- The application manifest declares standalone display and two raster icons. Private data remains server-fetched.

Vitest exercises calculations, validation, mocked server paths, and selected SQL text contracts. Live policy isolation needs a disposable Supabase environment.
