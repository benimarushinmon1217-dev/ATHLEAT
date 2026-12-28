# ATHLEAT Internal Data Map

> **Internal engineering inventory.** This document describes data flows visible in the repository source, migrations, and checked-in documentation. It is not a public privacy policy, legal advice, or proof of production configuration or provider behavior.

## Scope and confidence

The inventory covers the current application schema and code paths for authentication, nutrition, workouts, progress, data export, optional AI, and account deletion. It does not inspect hosted dashboards, runtime environment values, provider contracts, or production logs. Production behavior and retention must be confirmed with the operators of each configured service.

## Data held by ATHLEAT

| Area | Tables or service | Data represented |
| --- | --- | --- |
| Identity and sign-in | Supabase Auth `auth.users`; `public.profiles` | Supabase Auth manages email and password credentials. The app profile holds the user ID, optional display name, age, height, timezone, preferred units, onboarding completion, and timestamps. Passwords are not stored in an application table. |
| Goals and targets | `public.goals`; `public.daily_targets` | Goal type, current and target weight, weekly pace, activity level, effective dates, calorie and macro targets, calculation method, and calculation-input JSON. |
| Body progress | `public.body_measurements` | Weight, waist, or body-fat values and units; measurement/check-in dates and timestamps; optional notes. |
| Nutrition | `public.food_items`; `public.food_logs`; `public.food_favorites` | User-defined food details and optional barcode/image URL; logged food and brand snapshots, source/provenance, quantity, nutrient values, meal type, local date/timezone, and optional estimation confidence/notes; favorite provider identifiers and quantities. |
| Meal planning | `public.saved_meals`; `public.meal_plans` | Meal names, serving counts, ingredient JSON, meal type, planned dates, and copy lineage. Ingredients can contain food descriptions and nutrition snapshots. |
| Workouts | `public.custom_exercises`; `public.workouts`; `public.workout_schedule`; `public.workout_routines`; `public.workout_routine_exercises`; `public.workout_exercises`; `public.workout_sets` | Custom exercise names/descriptions and muscle/equipment details; workout names, notes, status and times; schedule/routine plans; exercise snapshots; repetitions, loads, set types, completion state, and optional set notes. |
| Shared catalog | `public.exercise_library` | Application exercise catalog content. This is not user-authored account data in the current schema. |
| Account removal | `public.account_deletion_requests` | User ID, request timestamp, and scheduled deletion deadline. The request is created only through the signed-in RPC. |
| AI rate limiting | `athleat_private.ai_quota_settings`; `athleat_private.ai_quota_windows` | A global request limit/window configuration and per-user counter/reset timestamp. These tables are in a non-exposed schema; they do not store prompts or AI replies. |

The application uses user-scoped queries and database row-level security (RLS) policies in the migrations. The shared exercise catalog is readable by authenticated users. The deletion worker uses a separate server-only service-role credential and a restricted purge RPC.

## Authentication and browser storage

- Sign-up, password sign-in, password reset, and password update go through Supabase Auth. The server validates the current identity with Supabase; session refresh uses Supabase cookies.
- Browser `localStorage` stores the selected theme preference. Browser `sessionStorage` stores a workout rest-timer state keyed by workout ID. The inspected code does not use browser storage for profile, nutrition, body, or workout history.
- No application upload flow, Supabase Storage bucket, or file-storage migration was found in the inspected source and migrations. `food_items` has an `image_url` field, and Open Food Facts results can contain an externally hosted product-image URL; that is a URL value, not evidence of an ATHLEAT-managed image upload.

## External requests and optional AI

Provider calls are made server-side by the application. The browser sends its request to ATHLEAT; the configured provider receives the request fields needed for the lookup or generation. The repository does not establish provider-side logging, retention, or training behavior.

| Provider | Request data visible in code | Returned data/use |
| --- | --- | --- |
| USDA FoodData Central | Food search text or a provider food identifier. A server-only USDA API credential is used for requests. | Food names, brands/data type, nutrient values, and attribution used for search or logging. |
| Open Food Facts | Food search text or a barcode. An optional configured contact email may be included in the request `User-Agent`. | Product name, brand, serving/nutrient data, barcode, attribution, and an allowed external product-image URL. |
| OpenAI, when configured | Meal interpretation sends the user's free-text meal description. ATHLEAT Intelligence sends the user's message plus the selected user-scoped context: profile age/height/units, goals, weight/body measurements, nutrition targets/log summaries, workout/exercise history or options, and derived progress summaries. | Structured food estimates or an Intelligence response. Estimates are presented for review; they enter account history only if the user saves/logs them. The app's code does not persist chat transcripts. |

AI calls require a server-side provider key. The app enforces a database-backed per-user request quota. The exact provider account, model configuration, contractual retention, and data-use settings are environment/provider-managed and are not established by source code. The AI estimate endpoint is optional; normal food search/manual entry do not depend on it.

## User exports

The authenticated account export returns JSON for profiles, goals, targets, measurements, foods, logs, favorites, meals/plans, custom exercises, workouts, routines/schedule, workout exercises, and sets. Separate CSV exports cover nutrition logs, workouts, and weight measurements, with date filtering for those history exports. The endpoint caps an export at 10,000 rows and 16 MiB.

The JSON account export includes the verified account's Supabase Auth user ID and login email; it does not include passwords or the full Auth record. It does not include the private AI quota tables or account-deletion request rows. The export is an application data export, not a copy of provider records, hosting logs, or backups.

## Account deletion behavior in the repository

1. A signed-in user can request deletion after entering the required confirmation when the server has the purge credentials and the operator has confirmed scheduled deletion is configured. The SQL RPC creates an idempotent request with `delete_after` seven days after `requested_at`.
2. The signed-in user can cancel while the deadline is still in the future. Cancellation removes the pending request; after the deadline the cancellation RPC does not remove it.
3. The purge route is guarded by a bearer secret and stays unavailable unless the schedule flag, purge secret, and Supabase service-role key are configured. The caller must arrange an external scheduler; the repository does not configure a hosted schedule.
4. The purge RPC processes at most 50 due requests per call, removes dependent workout rows in the required order, then deletes the Auth user so owner-linked records cascade. Actual deletion occurs when the configured worker successfully runs after the deadline; outages, failed runs, or a larger backlog can extend the delay, so the code alone does not guarantee an exact execution time.

The repository does not establish when managed-service backups, point-in-time recovery data, provider request logs, or hosting logs age out after an account is deleted. Database deletion must not be represented as proof that every backup or third-party copy has been immediately erased.

## Items requiring operator confirmation before a public privacy notice

- Production hosting provider, region, runtime logs/telemetry, and their retention settings.
- Supabase project region, backup/PITR retention, and operational access/retention controls.
- SMTP/email delivery provider, sender configuration, and its message/log retention.
- USDA, Open Food Facts, and OpenAI account settings, terms, and request-retention behavior; confirm whether any provider receives a configured contact email.
- Production scheduler identity, cadence, monitoring, retries, and proof that due deletion requests are processed.
- Applicable jurisdiction, service/privacy contact, and approved public privacy/retention language.

## Source references

- `src/types/database.ts`
- `supabase/migrations/` (profiles, onboarding, food logging, workout tracking, AI quota, meal plans, schedules, routines, and account deletion)
- `src/lib/supabase/server.ts`, `src/lib/supabase/proxy.ts`, and `src/features/auth/`
- `src/features/account/data-export.ts` and `src/app/api/account/export/route.ts`
- `src/services/food-data/`, `src/services/ai/`, and `src/services/nutrition/food-estimation.ts`
- `src/features/account-deletion/`, `src/app/api/cron/account-deletions/route.ts`, and `supabase/migrations/20261206000000_account_deletion.sql`
- `src/components/theme/theme-provider.tsx` and `src/features/workouts/rest-timer-store.ts`
