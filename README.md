# ATHLEAT

ATHLEAT is a mobile-first fitness and nutrition tracking application. Phase 0 established the Next.js application shell and design system. Phase 1 includes Supabase authentication, profile and goal onboarding, body-measurement history, and adjustable nutrition targets. Phase 2 adds provider-backed nutrition search, custom foods, meal logging, and daily nutrition summaries. Phase 3 adds workout sessions, exercise and set history, a timestamp-based rest timer, and basic training statistics. Phase 4 adds authenticated date-range progress analytics across existing body measurements, goals, nutrition logs/targets, and workout records without introducing duplicate data models. Phase 6 adds ATHLEAT Intelligence for data-grounded fitness questions, weekly reports, and reviewable recommendations.

The approved product architecture and longer-term data model are documented in [PROJECT_BLUEPRINT.md](./PROJECT_BLUEPRINT.md).

## Technology

- Next.js 16 App Router, React, and strict TypeScript
- Tailwind CSS v4 and shadcn/ui
- Supabase JavaScript client with `@supabase/ssr`
- Zod and React Hook Form
- Lucide React and system typography
- Open Food Facts server-side food search and barcode lookup; saved USDA nutrition snapshots remain intact
- Deterministic workout calculations and canonical lb load storage with metric/imperial input conversion
- Vitest for authentication, profile, nutrition, and workout validation and calculations

## Supabase project setup

1. Create a Supabase project in the Supabase dashboard.
2. In the project’s **Connect** settings, obtain the project URL and a public **publishable key**. A legacy public anon key is supported for older projects.
3. Copy `.env.example` to `.env.local` in the project root and set:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-public-publishable-key
   ```

   Or, for a legacy project, set `NEXT_PUBLIC_SUPABASE_ANON_KEY` instead of the publishable key. The publishable key takes precedence when both are supplied.
4. In Supabase **Authentication → URL Configuration**, set the local Site URL to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to the allowed redirect URLs. Add the equivalent production origin and callback URL when deploying.
5. Restart the Next.js development server after changing `.env.local`.

The values are public client credentials and are safe for `NEXT_PUBLIC_` use. Never put a Supabase secret or service-role key in the browser or in any `NEXT_PUBLIC_` variable. No real credentials or project URL are stored in this repository. When credentials are absent, sign-in forms explain the required setup and protected app routes display a setup notice.

## Food provider setup

- Current food search uses Open Food Facts only. Saved USDA nutrition snapshots remain intact; legacy provider detail lookups are available only when their optional server key is configured. New USDA searches are disabled for the local Philippines setup.
- Open Food Facts reads do not need an API key. ATHLEAT sends an identifying `ATHLEAT/0.1.0` User-Agent; set the optional `OPEN_FOOD_FACTS_CONTACT_EMAIL` to include a contact address, as recommended by Open Food Facts. Its documented search limit is 10 requests per minute per IP. Successful repeated queries are cached for five minutes in the running server process; this reduces duplicate traffic but does not raise the provider limit. Review the [Open Food Facts API documentation](https://openfoodfacts.github.io/openfoodfacts-server/api/), [terms](https://world.openfoodfacts.org/terms-of-use), [ODbL information](https://wiki.openfoodfacts.org/ODBL_License), and submit the [API usage form](https://docs.google.com/forms/d/e/1FAIpQLSdIE3D8qvjC_zRJw1W8OmuHhsWJ_NSckiiniAHlfaVwUZCziQ/viewform) before production use.
- The optional server-only `USDA_FDC_API_KEY` is retained for looking up existing USDA-backed references. New text searches do not call USDA.
- Text search uses the documented Open Food Facts search endpoint; product lookup by typed barcode is supported. Search requests are explicit, not sent while typing. Result thumbnails load directly from Open Food Facts instead of passing through the Next image proxy.
- USDA values are normalized to the provider's per-100-g reference basis. Open Food Facts uses its per-100-g values when available and otherwise retains per-serving values. Missing nutrients remain unavailable; no conversion between mass, volume, and serving units is inferred.
- AI-assisted meal interpretation is optional. Set the server-only `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`) in `.env.local`; neither is exposed to the browser. Without a key, the app reports that interpretation is unavailable and database search/manual logging continue to work. Results are clearly marked unverified, portion assumptions and confidence are shown, and users must review and confirm before saving. Signed server estimate tokens prevent edited browser payloads from replacing AI-returned nutrient values. The configured AI provider is not considered a verified food database; use the per-item verified-data search action to look for Open Food Facts records.
- `/intelligence` reuses the same server-only OpenAI key/model for authenticated questions, nutrition guidance, on-demand previous-local-week reports, and workout suggestions. Questions can analyze the last 30 or 90 days. It gathers bounded, user-scoped summaries from the existing profile, goal, check-in, workout/set, food-log, and daily-target records; the shared exercise catalog is read-only and custom exercises remain owner-scoped. AI replies are schema-validated, suggested exercises must match the catalog and stated equipment, and workout suggestions are never saved automatically. Food and workout text is treated as untrusted context. Conversations remain in client memory only and are cleared on refresh/navigation; no new conversation table or migration is introduced.
- ATHLEAT Intelligence and meal interpretation share a database-backed per-user quota. The default allows 10 requests in a 600-second window beginning on the first accepted request. Apply the durable quota migration before deploying the updated AI routes. Both routes return HTTP 503 if quota verification is unavailable.

## Database migrations

All schema changes are captured in the ordered files under `supabase/migrations`; never apply an old partial sequence or make manual schema changes outside a migration. For a disposable local database and its synthetic-account checks, follow [local migration verification](docs/LOCAL_MIGRATION_VERIFICATION.md). Use the [production deployment runbook](docs/PRODUCTION_DEPLOYMENT.md) only after the release gates and explicit environment authorization are satisfied.

## Authentication flow

- `/register` creates a Supabase Auth account. If email confirmation is enabled, the user follows the confirmation email through `/auth/callback`; otherwise the new session continues directly to the app.
- `/login` signs in with email and password.
- `/forgot-password` sends a non-enumerating reset email response. The email callback exchanges its one-time code and opens `/reset-password` to set the new password.
- `/reset-password` requires the recovery session.
- First-time authenticated users are sent to `/onboarding`, a six-step profile/goal wizard. The initial timezone suggestion comes from the browser; `Asia/Manila` is only a fallback.
- The wizard stores age (not date of birth), height in centimeters, and weight in kilograms. New profiles default to imperial units; existing selections are preserved and measurements are converted at input/display boundaries. Goal and target changes create new historical versions; repeated identical submissions are idempotent.
- `/settings/profile` reuses the onboarding wizard to edit profile details, current weight, goals, and nutrition targets. The dashboard displays current profile/goal/weight/target information.
- `/nutrition` checks sourced local Philippine foods first and uses Open Food Facts for unmatched searches; new searches do not use USDA. It accepts typed barcode lookup, lets users create private custom foods, and logs foods into breakfast, lunch, dinner, or snacks. Provider details are fetched again server-side at save time so browser-submitted nutrients are not trusted. Users can edit a saved entry's quantity or meal and delete entries; editing uses its original nutrient snapshot.
- The Nutrition page also offers optional AI meal description and editable review. Estimate-only values are signed server-side and recalculated from those verified payloads when saved. Provider foods, custom foods, and confirmed estimates can be logged for the selected local date through today. AI and user estimates are stored with distinct sources and immutable provenance.
- Nutrition history follows the user's local calendar date and supports browsing previous days. Each viewed day uses the target version effective during that day; past entries can be reviewed and edited.
- `/workouts` allows one active session per user, a collapsible exercise library, exercise search and muscle filtering, custom exercise creation, desktop drag-and-drop plus accessible move controls with serialized persistence and rollback, set entry/completion/editing, a rest timer, workout completion, and workout history. Completed workout records can be renamed, edited at the set level, or deleted.
- Workout history filters use the user's local current week or month. The dashboard shows workouts completed in the current local week, the latest completed session, and a start/continue action.
- Workout volume is `sum(completed repetitions × external load in lbs)` for completed sets with an external load; every completed set contributes to repetition and set counts, and sets with no external load are reported separately as bodyweight activity. Metric preferences convert this canonical volume for display. No estimated one-rep max or unrecorded workout history is created.
- Nutrition amounts are scaled as `reference nutrient value × logged quantity ÷ reference quantity`, then rounded to three decimal places. The selected unit must match the provider's basis (`g`, `ml`, or `serving`); no mass/volume conversion is assumed. Nutrient values absent from the source remain null and daily totals mark affected nutrients partial.
- A log's UTC instant and local calendar date are derived on the server from the authenticated profile timezone. The timezone and local date are stored on the row and database-validated, so later timezone changes do not shift history.
- Daily nutrition totals are derived from saved `food_logs`; today's targets come from the latest active `daily_targets` row, while historical days use the target version effective during that local day. The profile target loader explicitly selects the newest active version and regression tests verify saved values are used consistently by settings and the dashboard rather than replaced with defaults.
- Suggested targets use a deterministic, non-sex-specific estimate: average Mifflin–St Jeor BMR (`10 × kg + 6.25 × cm − 5 × age − 78.5`), multiplied by the selected activity factor (1.2, 1.375, 1.55, 1.725, or 1.9). Goal pace adjusts maintenance by `7,700 kcal × kg/week ÷ 7`; the suggested pace choices are 0.25%, 0.5%, or 0.7% of current body weight per week. Protein is estimated at 1.6 g/kg and fat at up to 0.8 g/kg, with carbohydrate calories filling the remainder. The target range is technically bounded to 1,000–10,000 kcal/day, and macro calories must remain within 10% or 50 kcal (whichever is greater) of the target. These are planning estimates, not medical advice; users can adjust targets.
- The protected application route `/` verifies the user on the server with `auth.getUser()`. The Next.js 16 `src/proxy.ts` refreshes cookie-backed sessions, verifies JWT claims with `auth.getClaims()`, and redirects anonymous/authenticated visitors according to route access.
- `/login`, `/register`, and `/forgot-password` remain accessible without a session; signed-in users are redirected to the app.
- The browser and server clients use the same validated public Supabase configuration. The server client reads/writes auth cookies through Next.js; the proxy forwards refreshed cookies to both the request and response.

## Install and run

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Commands

```powershell
npm run dev       # Start the local development server
npm run lint      # Run ESLint
npm run typecheck # Run the TypeScript compiler without emitting files
npm test          # Run unit, calculation, action, and migration-contract tests
npm run verify:release # Run local lint, typecheck, tests, build, guards, and HTTP smoke checks
npm run test:watch
npm run build     # Create a production build
npm run start     # Serve the production build locally
```

Unit tests run without Supabase credentials. Apply the complete migration sequence to a disposable development database before verifying live authentication, target history, nutrition, workout persistence, and RLS ownership. Open Food Facts search uses its public request limit; repeated successful searches may use the local process cache.

## Project structure

```text
src/
  app/
    (app)/             # Server-protected dashboard, nutrition and workout trackers, onboarding, profile editing, and reset form
    api/nutrition/     # Authenticated server routes for provider search, details, and barcode lookup
    (auth)/            # Login, registration, and password reset request pages
    auth/callback/     # Supabase one-time code exchange
  components/
    layout/            # Responsive application shell
    ui/                # shadcn/ui primitives
  domain/goals/        # Deterministic target formula
  domain/nutrition/    # Serving calculations, daily summaries, and nutrition types
  domain/workouts/   # Load conversions, completed-set metrics, history ranges, and workout summaries
  features/auth/       # Forms, validation schemas, and auth actions
  features/profile/    # Onboarding, profile editing, data reads, and save action
  features/nutrition/  # Tracker UI, validation, data reads, and server actions
  features/workouts/ # Exercise/session/set UI, validation, data reads, and server actions
  services/food-data/  # Server-only USDA and Open Food Facts adapters
  lib/
    auth/              # Route policy and server identity helper
    supabase/           # Typed browser, server, and session-refresh clients
    units/              # Canonical kg/cm conversion helpers
    dates/              # User-timezone local date helpers
  types/database.ts    # Typed Supabase Database contract
supabase/
  migrations/          # Versioned SQL migrations
tests/
  unit/
  integration/
  e2e/
```

## License

The GitHub repository is public for viewing, but no license file or license metadata is present. The owner has not selected an open-source license yet. Public visibility alone does not grant permission to reuse, modify, or redistribute this code.
