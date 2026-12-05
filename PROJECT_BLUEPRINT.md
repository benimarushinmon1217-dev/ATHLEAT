# ATHLEAT Project Blueprint

## 1. Workspace assessment

The workspace is currently empty. It contains no application source, package manifest, framework configuration, environment files, or tests. There are therefore no existing dependencies or conventions to retain.

This blueprint proposes a greenfield implementation. It deliberately does not scaffold the application or install dependencies; implementation should begin only after this architecture is reviewed and approved.

## 2. Product and architecture decisions

### Product foundation

- Build a responsive, mobile-first fitness and nutrition application that works well as an installable PWA.
- Treat user-entered and provider-sourced records as distinct from AI interpretations. AI may help parse descriptions and find candidate foods, but must never supply or silently certify nutrition facts.
- Persist user data in PostgreSQL through Supabase. Use server-side Next.js functionality for trusted operations and keep provider credentials out of browser code.
- Use deterministic, tested domain calculations for calories, macronutrients, targets, workout volume, and progress summaries.
- Deliver modules incrementally. The first implementation milestone should establish the app shell, authentication, user profile, and secure persistence—not build every feature at once.

### Recommended stack

| Area | Recommendation | Notes |
|---|---|---|
| Web application | Next.js App Router, React, TypeScript (strict) | One TypeScript codebase for UI and server-side endpoints. |
| Styling | Tailwind CSS and shadcn/ui | Accessible, composable primitives; own the product styling rather than adopting a generic template. |
| Icons and typography | Lucide React; Inter or Geist | Use a consistent icon size/stroke and a restrained type scale. |
| Forms and validation | React Hook Form and Zod | Share schemas where appropriate; validate again at trusted server boundaries. |
| Data and authentication | Supabase Auth, PostgreSQL, Supabase Storage | Use the official Supabase SSR integration for cookie-aware server rendering and auth. |
| Charts | Recharts (or another accessible React chart library chosen during analytics phase) | Keep charting isolated behind reusable components. |
| Testing | Vitest and Testing Library; Playwright for critical end-to-end flows | Test domain calculations and authorization boundaries, not only rendering. |
| Hosting | A Next.js-compatible host plus Supabase | Decide deployment provider, environments, and backup policy before production launch. |

Use the latest mutually compatible stable releases when scaffolding, and commit the lockfile. Reassess framework and provider guidance at implementation time rather than pinning version numbers in this planning document.

## 3. Proposed folder architecture

```text
src/
  app/
    (public)/
      login/
      signup/
    (app)/
      dashboard/
      nutrition/
      workouts/
      analytics/
      settings/
    api/                         # Small server routes for provider-backed operations
    layout.tsx
    globals.css
  components/
    ui/                          # shadcn/ui primitives
    layout/                      # Navigation, page shell, responsive app chrome
    shared/                      # Reusable product-level components
    dashboard/
    nutrition/
    workouts/
    analytics/
  features/
    auth/
    profile/
    nutrition/
    workouts/
    analytics/
  lib/
    supabase/
      client.ts                  # Browser-safe client
      server.ts                  # Server/cookie-aware client
      middleware.ts              # Session refresh helper if required by chosen setup
    validation/
    units/
    dates/
    errors/
  services/
    food-data/                   # Provider adapters and normalized food search
    ai/                          # Structured interpretation adapter, if enabled
  domain/
    nutrition/                   # Deterministic nutrient/serving calculations
    workouts/                    # Volume and progression calculations
    goals/                       # Target calculation rules, with explicit inputs
  types/
supabase/
  migrations/
  seed.sql
tests/
  unit/
  integration/
  e2e/
public/
  icons/
  manifest.webmanifest
```

Keep route files focused on composing screens and handling HTTP boundaries. Put reusable business rules in `domain/`, persistence and provider orchestration behind feature/service boundaries, and presentational reusable UI in `components/`. Avoid a second abstraction layer for trivial one-off logic.

## 4. Feature breakdown and phased roadmap

Each phase should finish with working behavior, tests for important rules, and a review before expanding scope. The initial release prioritizes authentication/onboarding, profile/goals, nutrition logging, the daily dashboard, workout tracking, and analytics. Barcode scanning and AI-assisted food interpretation are deferred until the underlying nutrition system is reliable.

### Phase 0 — Approved foundation and project setup

- Confirm this blueprint and any product decisions that affect data ownership or calculations.
- Scaffold Next.js with TypeScript, Tailwind, linting/formatting, and environment-variable validation.
- Add shadcn/ui and establish tokens, global layout, and accessible navigation.
- Create Supabase local/development configuration and the initial migration workflow.
- Add CI checks for lint, type-check, tests, and production build.

**Exit criteria:** Clean install/build; documented local setup; no secrets committed; basic responsive app shell.

### Phase 1 — Authentication, profile, and secure persistence

- Implement signup, login, logout, and protected application routes.
- Add onboarding, user profile, timezone and measurement/unit preferences, goal history, and configurable calorie/macronutrient targets.
- Make target calculation inputs and formula/version explicit; allow user overrides and retain prior target history. Clearly state that targets are not medical advice.
- Establish Supabase Row Level Security (RLS) and test cross-user isolation.
- Add loading, empty, validation, and error states.

**Exit criteria:** Authenticated users can complete onboarding and maintain their profile, goals, and targets; prior goal/target records remain historically interpretable; unauthorized and cross-user access is denied.

### Phase 2 — Nutrition foundation

- Integrate USDA FoodData Central as the primary general nutrition provider and Open Food Facts for packaged-food and barcode-oriented lookup. Normalize both behind provider adapters and support user-owned custom foods.
- Add serving/quantity selection, meal categories, daily meal history, and food logging.
- Preserve provider identifiers, attribution, nutrient reference bases, and units. Snapshot the selected nutrition values and provenance immutably on each logged item.
- Implement deterministic daily calorie/macronutrient totals using the unit conversion and rounding rules in the data model.
- Define and validate the user's local date and timezone at logging time; enforce consistency between the logged instant and assigned day.

**Exit criteria:** A user can search both provider sources, create custom foods, log measured servings, edit/delete logs, and see reproducible daily totals. Provider updates do not rewrite historical snapshots, and logs cannot be assigned to an inconsistent local day.

### Phase 3 — Dashboard and water tracking

- Build daily calorie and macro summaries, target progress, meals, water, and recent activity/workout summaries.
- Add quick actions that navigate to real logging flows.
- Use the same stored local-date/timezone semantics as nutrition logging for dashboard selection and water records; test midnight and daylight-saving boundaries.

**Exit criteria:** Dashboard totals agree with persisted source records and handle empty days and timezone boundaries.

### Phase 4 — Workout tracking

- Create/edit workout sessions and exercise entries with historical exercise-name snapshots.
- Track individual sets with repetitions, load, duration, distance, and applicable set types.
- Add a curated exercise library and exercise/muscle-group metadata.
- Build exercise history, training volume, and progressive-overload views from actual recorded sets.

**Exit criteria:** Workout and set data persists; volume and history derive reproducibly from actual eligible sets, without fabricating missing values.

### Phase 5 — Analytics

- Add weight and body-measurement history, nutrition trends, workout frequency, and strength/volume trends.
- Provide daily, weekly, and monthly ranges with accessible chart summaries and tabular alternatives.

**Exit criteria:** Charts use correct date windows and units, and every aggregate can be traced to stored records.

### Phase 6 — Barcode lookup and AI-assisted food interpretation

- Add barcode capture/lookup through Open Food Facts, with manual search and entry fallback for unavailable or incomplete product data.
- Accept natural-language descriptions and return a typed interpretation: candidate food items, quantities/units, and uncertainty.
- Match candidates to USDA FoodData Central, Open Food Facts, or user-created custom foods; show structured facts and require user confirmation before logging.
- Clearly mark unmatched or ambiguous items; never turn AI-estimated nutrients into verified values.
- Add rate limits, privacy-conscious logging, provider error handling, and cost controls.

**Exit criteria:** Barcode and AI results remain suggestions until confirmed against structured source data or explicitly entered by the user; no AI-generated nutrient estimate is silently logged as verified fact.

### Phase 7 — PWA, polish, and production readiness

- Add manifest, app icons, installability checks, and offline behavior appropriate to sensitive/personal data.
- Review accessibility, responsive layouts, performance, privacy, retention/export, backups, and monitoring.
- Add production deployment and environment-specific configuration.

**Exit criteria:** Installable on supported devices; production checks, recovery plan, and operational documentation are in place.

## 5. Data model and relationships

Use UUID primary keys, `timestamptz` for instants, `date` for explicit local-day grouping, exact `numeric` values for nutrition and measurements, foreign keys, and `created_at`/`updated_at` where useful. Every user-owned table should include `user_id` and have RLS policies enforcing ownership. Use database migrations as the source of truth.

For meals and water logs, store the event instant in UTC and also store the local calendar date and IANA timezone name that applied when the record was created. Derive those local fields on the trusted server from the authenticated user's timezone; do not accept an arbitrary day from the browser. Preserve the timezone snapshot and local date on historical records when the profile timezone later changes. Add a database trigger/constraint-backed validation that the stored local date agrees with the event instant interpreted in the stored timezone. Updates to an event instant must recalculate or reject a stale local date atomically. Group daily totals by this stored local date, never by the database server timezone.

Normalize mass to grams and volume to milliliters only when the source provides a valid conversion; do not convert volume to mass without a known food-specific density. Preserve original serving quantity/unit and provider reference basis. Calculate from exact stored source values at adequate decimal precision, aggregate before presentation rounding, and apply one documented rule everywhere: round displayed energy to the nearest whole kcal and displayed macro/measurement amounts to one decimal place using decimal half-up rounding. Store unrounded snapshot values at supported precision so display rounding does not compound.

Add database checks for valid positive serving quantities, nonnegative nutrient values, supported units, valid goal/measurement ranges, and compatible set metrics. Use foreign keys and uniqueness constraints for provider identities and ordered child records. Add indexes for common access paths, including user/date lookups on meals and water logs, user/time lookups on workouts and measurements, meal-to-item and workout-to-exercise-to-set joins, and provider/source identifiers on foods. Evaluate indexes against query plans; avoid duplicating indexes already created by primary/unique constraints. RLS policies must apply to all user-owned rows and be tested independently of application checks.

### Identity and goals

- **profiles** — one row per `auth.users` account; display name, optional birth date only if needed, height, preferred units, IANA timezone, and profile preferences. `profiles.id` references `auth.users.id`.
- **goals** — user-owned goal history with goal type, target value/unit, effective start date, and optional exclusive end date. Preserve superseded goals rather than overwriting them.
- **daily_targets** — user-owned calorie and macro targets with effective date range, provenance (`manual` or `calculated`), explicit calculation method/version, and a snapshot of the inputs used. Use typed columns for calorie/protein/carbohydrate/fat values; do not hide core values only in JSON. User edits create a new effective target version. Enforce valid ranges and prevent ambiguous overlapping active ranges for the same target scope. A calculated target is a configurable aid, not medical advice.

### Nutrition

- **foods** — normalized food identity, display name, brand, source (`usda`, `open_food_facts`, `custom`), provider identifier, owner for custom foods, attribution, and availability metadata. USDA FoodData Central is primary for general nutrition data; Open Food Facts supports packaged-food and barcode-oriented lookup. Keep provider records distinct by source and identifier, enforce uniqueness for non-null provider identifiers within a source, and retain attribution when caching is permitted.
- **food_nutrients** — nutrient code, exact quantity, unit, reference amount and reference unit (for example per 100 g or 100 ml), source identifier/version, and update metadata. Preserve provider-native reference basis and units; do not conflate calories/kcal with kJ or grams with milligrams.
- **servings** — food-specific serving label and quantity/unit, with gram/milliliter equivalent only when supported by provider data or a documented user conversion. Custom foods are user-owned and require explicit nutrient values/reference basis.
- **meals** — user-owned meal-log container with meal category, event instant, `local_date`, and `timezone_at_log`. The trusted server derives the local date from the authenticated profile timezone; a database trigger/constraint validates that date against the event instant and timezone. Index by `(user_id, local_date)` and preserve historical timezone/date when profile settings change.
- **meal_items** — each logged food and quantity, serving/unit, and immutable nutrient snapshot at logging time, including nutrient amounts, units, reference basis, source/provider identifiers, attribution, and verification/provenance status. Link to `foods` where possible, but historical totals use the snapshot and never silently refresh it from a provider. Preserve original quantity and serving unit as well as normalized quantity where conversion is valid.
- **saved_meals** and **saved_meal_items** — reusable user-defined meal templates; logging a saved meal creates ordinary meal and item records/snapshots.
- **water_logs** — user, exact amount/unit, event instant, `local_date`, and `timezone_at_log`; apply the same trusted derivation, database consistency validation, historical preservation, and `(user_id, local_date)` index as meals.

Relationships: a profile has many goals, target versions, meals, and water logs; a meal has many meal items; a food has nutrient records and servings; a meal item may reference a food and optionally a serving, while its immutable nutrient snapshot remains authoritative for historical totals. Enforce same-user ownership across user-owned parent/child records with composite foreign keys or equivalent database constraints in addition to RLS.

### Workouts and progress

- **exercises** — shared catalog records and/or user-created exercises, including equipment, movement type, and primary/secondary muscle groups.
- **workouts** — user-owned workout session with start/end time, title, notes, and status.
- **workout_exercises** — ordered exercise entries within a workout, optionally linked to a catalog exercise; always snapshot the exercise display name and relevant type at workout time so catalog edits/deletion cannot rewrite history.
- **sets** — individual ordered set records with set type (for example warm-up, working, drop, or failure), optional nonnegative repetitions, load with explicit unit, duration in seconds, and distance in meters. Validate at least one applicable performance measure, disallow incompatible combinations where the exercise type requires it, and preserve the original entry or canonical conversion consistently.
- **body_measurements** — the single measurement-history table for body weight and other measurements (for example waist circumference or body-fat percentage), with measurement type, exact value, unit, measured instant, and optional note/source. Use a constrained measurement-type/unit pairing and a `(user_id, measurement_type, measured_at)` index. Do not create a separate `weight_logs` table; weight is a measurement type in this unified model.

Relationships: a user has many workouts and body measurements; a workout has ordered workout exercises, each with individual sets; an exercise may be referenced by many workout exercise entries. Use uniqueness constraints for ordering within a parent (such as `(workout_id, position)` and `(workout_exercise_id, set_number)`) and indexes for user/time history queries.

Training volume must be derived from recorded resistance sets, not estimates or planned sets. For applicable sets with both load and repetitions, compute volume as normalized load multiplied by repetitions and sum the set values. Do not count duration-only or distance-only records as load volume. Make inclusion of warm-up, drop, or other set types explicit and consistent in analytics; expose the rule rather than silently mixing categories. Exercise history and progressive-overload comparisons must use the historical exercise-name/type snapshot, set metrics, and units. Do not fabricate missing performance values.

### Supporting records (add when needed)

- **ai_interpretation_requests** only if auditing/retention is justified; minimize sensitive prompt storage and set retention deliberately.
- **provider_sync_metadata** only if provider refresh/caching requires it.

Avoid prematurely building social, messaging, wearable, supplement, or medical-record tables; these expand privacy and product scope.

## 6. External APIs and integrations

### Required or likely

- **Supabase Auth, Database, and Storage:** Authentication, PostgreSQL persistence, and optional user media. Storage is not required for initial nutrition/workout milestones.
- **USDA FoodData Central:** Primary general nutrition data provider. Preserve FoodData Central identifiers, nutrient units/reference bases, and required attribution; keep API keys server-side and confirm current terms, caching, and rate limits during implementation.
- **Open Food Facts:** Provider for packaged-food lookup and barcode-oriented coverage. Preserve product identifiers, source attribution, units, and reference basis; account for incomplete or user-contributed product data and applicable data/license terms.
- **Custom foods:** Created and maintained by the user, with explicit nutrient values, units, reference basis, and serving information. Mark as user-authored rather than provider-verified.
- **AI provider (later phase):** Natural-language parsing only, with constrained structured output and server-side secret management. Treat the response as untrusted candidate data; source facts must come from the nutrition provider or explicit user input and be confirmed.

### Optional / later

- **Barcode scanning:** Deferred until nutrition logging and provider-backed food handling are functional. ZXing or a maintained browser-compatible equivalent can decode camera input locally; use Open Food Facts for lookup and handle permissions, unsupported devices, missing products, and manual entry.
- **Charts:** No external API required; choose a client-side chart library.
- **PWA:** Web manifest and service worker do not require a third-party API. Do not cache authenticated personal data without a reviewed privacy/offline policy.
- **Email, push notifications, wearable integrations:** Defer until a concrete product need and provider/privacy review.

## 7. Design system and reusable UI guidelines

### Tokens

| Token | Hex | Suggested use |
|---|---|---|
| Midnight Navy | `#0B1424` | Dark surfaces, text on light backgrounds |
| Deep Ocean | `#14243A` | Elevated dark surfaces, navigation |
| Electric Blue | `#268BFF` | Primary actions, selected states, key data |
| Sky Blue | `#55B8FF` | Secondary accents and chart gradients |
| Ice Blue | `#D9EEFF` | Soft selected backgrounds and highlights |
| Cloud White | `#F2F7FF` | Light page background |
| Slate | `#8B9DB5` | Secondary text and subdued icons; verify contrast |

Define semantic tokens (background, surface, foreground, muted, primary, border, success, warning, destructive) rather than scattering raw hex values across components. Check text and control contrast in both themes if dark mode is added.

### Component guidelines

- Build on accessible shadcn/ui primitives; keep product-specific variants and behavior in shared components.
- Prefer semantic HTML, visible focus states, keyboard operation, associated labels, and clear validation/error text.
- Create reusable primitives for page headers, cards, metric summaries, progress indicators, date navigation, empty states, loading states, and confirmation dialogs.
- Keep formatting and calculations out of view components. Pass typed, already-computed values into display components.
- Use consistent spacing, radius, elevation, icon dimensions, and responsive breakpoints. Avoid unnecessary gradients, animation, and decorative dashboard clutter.
- For charts, include labels/tooltips, appropriate units, empty states, and an accessible textual or tabular equivalent.
- Ensure mobile touch targets, responsive navigation, and forms that remain usable with a virtual keyboard.

## 8. Coding, data, and API conventions

- Enable strict TypeScript; avoid `any`. Use domain types for persisted and calculated data rather than loosely typed component props.
- Validate all untrusted inputs with schemas at API/form boundaries. Database constraints and RLS remain necessary; frontend checks are not authorization.
- Keep server-only code and credentials in server modules. Use environment-variable validation and commit only a `.env.example` containing variable names and safe descriptions, never real values.
- Use explicit units in names and types (for example `weightKg`, `waterMl`) or a well-defined quantity/unit pair; convert at boundaries and test conversions.
- Store event timestamps in UTC and retain the event-time IANA timezone and derived local date for meals and water. Derive these on the trusted server, validate their consistency in the database, and never regroup historical records using a subsequently changed profile timezone.
- Store nutrient amounts with exact numeric values, units, and reference bases; normalize only compatible units, aggregate before display rounding, and apply decimal half-up rounding consistently (whole kcal, one decimal for displayed macros/measurements).
- Store immutable nutrition values, reference basis, source identifiers, attribution, and provenance on logged items. Provider corrections or refreshes must not retroactively alter historical logs.
- Use database checks, uniqueness rules, foreign keys, same-user parent/child constraints, and indexes for user/date and user/time access patterns; test date consistency, constraints, and query paths alongside RLS.
- Keep one body-measurement history table with constrained measurement types and units; weight is represented as a measurement type rather than duplicated in a separate table.
- Calculate training volume only from eligible recorded set load/repetition pairs. Preserve exercise names and set details as recorded for historical exercise comparisons.
- Return consistent, typed server errors; report provider failures rather than silently substituting fabricated or empty success-shaped data.
- Keep database access behind server-side feature/service functions where practical. Do not rely on client-provided `user_id`; derive identity from the authenticated session.
- Use migrations for schema changes. Test RLS with at least two users and verify read, insert, update, and delete isolation.
- Add unit tests for calculations/validation, integration tests for persistence and authorization, and end-to-end tests for critical user flows.

## 9. Technical risks and dependencies

| Risk / dependency | Why it matters | Mitigation / decision point |
|---|---|---|
| Nutrition data coverage and licensing | USDA FoodData Central and Open Food Facts differ in coverage, quality, attribution, and caching terms. | Use USDA FoodData Central as primary general data and Open Food Facts for packaged/barcode lookup; preserve source identifiers and attribution, validate data completeness, and check terms/rate limits. |
| AI hallucination or ambiguous portions | Plausible but false nutrition values can undermine trust. | AI only parses candidates; source and show structured nutrition facts, uncertainty, and confirmation before logging. |
| Historical nutrient drift | Provider updates could change old daily totals. | Store immutable nutrient snapshots and provenance on meal items. |
| RLS and user isolation | A client-side bug must not expose another user's health-related data. | RLS on every user-owned table, server-side identity derivation, and cross-user authorization tests. |
| Unit conversion and rounding | Serving sizes, household measures, and energy units are inconsistent. | Preserve source basis; normalize only valid conversions; aggregate exact values before decimal half-up display rounding; test conversion boundaries. |
| Timezones and daily boundaries | Logs near midnight can appear on the wrong day or be relabeled after a timezone change. | Derive local date from event instant and event-time timezone, validate at the database boundary, preserve historical timezone snapshots, and test DST/midnight cases. |
| Goal and calorie target assumptions | Generic formulas can be inappropriate or misleading. | Preserve explicit inputs/formula version and target history; allow user adjustments; communicate that calculated targets are not medical advice. |
| Workout history integrity | Catalog changes or incomplete set data can distort historical progression and volume. | Snapshot exercise names/types, keep individual sets, normalize load units, and calculate volume only from actual eligible load/repetition records. |
| Data integrity and query performance | Inconsistent date fields, duplicate provider identities, or missing indexes can corrupt totals or slow history views. | Add constraints/foreign keys/uniqueness, same-user parent-child enforcement, and workload-aligned user/date/time/provider indexes; test the database rules. |
| Provider latency, outages, and limits | Search/AI can become unavailable or expensive. | Timeouts, explicit errors, rate limits, bounded retries, caching where terms permit, and cost monitoring. |
| PWA offline expectations | Offline writes can conflict with auth, data freshness, and privacy. | Defer offline data sync until its behavior and encrypted/device-sharing implications are specified. |
| Scope growth | Wearables, social features, and expansive catalogs delay core reliability. | Keep the phased roadmap and require approval before adding cross-cutting features. |

Key dependencies: auth and RLS precede all persisted user modules; onboarding establishes timezone and units before reliable daily grouping; USDA/Open Food Facts normalization and custom-food provenance precede nutrition totals; nutrition logging precedes the daily dashboard; individual set records and exercise snapshots precede workout history and analytics; unified measurement history and stable daily aggregates precede trend reports. Barcode capture and AI interpretation follow the functional nutrition foundation. PWA offline capabilities should follow a privacy and synchronization design.

## 10. Initial setup commands (after approval)

From the empty workspace, use the following PowerShell commands. These scaffold only the web project; configure Supabase and add feature dependencies in their relevant approved phases.

```powershell
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"
npx shadcn@latest init
npm install @supabase/supabase-js @supabase/ssr zod react-hook-form @hookform/resolvers lucide-react
npm install -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
```

If the CLI asks whether it may write into the current directory, confirm only after verifying the workspace is still empty. Add Playwright and Supabase CLI when the corresponding test/local-backend phase begins. Keep credentials in ignored local environment files and provision production secrets through the deployment platform.

## 11. Approval checkpoint

This refinement updates the approved general direction with explicit nutrition providers, immutable historical records, local-date integrity rules, a unified measurement model, and a revised initial-release priority. No application code, dependencies, schema migrations, or credentials have been created. Review and give final approval to this blueprint before beginning Phase 0. Decisions still to confirm at implementation time include deployment provider, exact nutrient/reference-unit mapping, provider attribution/cache behavior under current terms, and the target-calculation policy and defaults.
