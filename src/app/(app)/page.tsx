import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { CalendarDays, Plus, ScanBarcode, Scale, Utensils } from "lucide-react";

import { AuthenticatedPageBoundary } from "@/components/layout/authenticated-page-boundary";
import { getRollingWeightTrend } from "@/domain/progress/analytics";
import { ProfileLoadError } from "@/features/profile/components/profile-load-error";
import { loadProfileWizardData } from "@/features/profile/data";
import { progressCheckinHref } from "@/features/progress/navigation";
import { loadFoodLogsForDate } from "@/features/nutrition/data";
import { TodayNutritionSummary } from "@/features/nutrition/components/today-nutrition-summary";
import { WorkoutDashboardSummary } from "@/features/workouts/components/workout-dashboard-summary";
import { loadWorkoutDashboardData } from "@/features/workouts/data";
import { loadWorkoutSchedule } from "@/features/workouts/schedule-data";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { addCalendarDays, getLocalDateForTimeZone, getStartOfLocalDateUtc } from "@/lib/dates/local-date";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { kilogramsToWeight } from "@/lib/units/conversions";

const goalLabels = { lose: "Lose weight", maintain: "Maintain weight", gain: "Gain weight" } as const;
const dateLabel = new Intl.DateTimeFormat("en", { dateStyle: "full", timeZone: "UTC" });
const scheduleLabel = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const dateAtUtc = (date: string) => new Date(`${date}T12:00:00Z`);
const linkClass = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring";

export default function DashboardPage() {
  return (
    <AuthenticatedPageBoundary>
      <DashboardContent />
    </AuthenticatedPageBoundary>
  );
}

async function DashboardContent() {
  await connection();
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const supabase = await createSupabaseServerClient();
  const result = await loadProfileWizardData(supabase, user.id);
  if (result.error) return <ProfileLoadError message={result.error} />;
  const { profile, currentWeightKg, activeGoal, activeTargets } = result.data;
  if (!profile?.onboarding_completed_at) redirect("/onboarding");

  const now = new Date();
  const today = getLocalDateForTimeZone(now, profile.timezone);
  const trendStart = getStartOfLocalDateUtc(addCalendarDays(today, -6), profile.timezone);
  const [nutrition, workouts, recentWeights, schedule, mealPlans] = await Promise.all([
    loadFoodLogsForDate(supabase, user.id, today),
    loadWorkoutDashboardData(supabase, user.id, today, profile.timezone),
    supabase.from("body_measurements").select("value,measured_at")
      .eq("user_id", user.id).eq("measurement_type", "weight").eq("unit", "kg")
      .gte("measured_at", trendStart.toISOString()).lte("measured_at", now.toISOString())
      .order("measured_at", { ascending: true }),
    loadWorkoutSchedule(supabase, user.id, today, addCalendarDays(today, 6), today),
    supabase.from("meal_plans").select("id,name,meal_type").eq("user_id", user.id)
      .eq("planned_date", today).order("id").limit(4),
  ]);
  const recentTrend = getRollingWeightTrend((recentWeights.data ?? []).map((weight) => ({
    date: getLocalDateForTimeZone(new Date(weight.measured_at), profile.timezone),
    valueKg: weight.value,
  }))).at(-1)?.valueKg ?? null;
  const units = profile.preferred_units;
  const weightLabel = (kg: number | null) => kg === null ? "Unavailable"
    : `${kilogramsToWeight(kg, units).toFixed(1)} ${units === "metric" ? "kg" : "lb"}`;
  const upcoming = schedule.entries.filter((entry) =>
    entry.local_date === today || entry.status === "planned" || entry.status === "rest",
  ).slice(0, 4);
  const mealPlanHref = `/nutrition?planDate=${today}#meal-planner`;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-6 sm:px-7 sm:pt-9 lg:px-10">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <time dateTime={today} className="text-sm font-medium text-muted-foreground">{dateLabel.format(dateAtUtc(today))}</time>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Today’s overview</h1>
          {profile.display_name && <p className="mt-1 break-words text-sm text-muted-foreground">Welcome, {profile.display_name}.</p>}
        </div>
        <Link href="/calendar" className={linkClass}><CalendarDays aria-hidden="true" size={17} /> Calendar</Link>
      </header>

      <nav aria-label="Quick actions" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Link href="/nutrition#food-search" className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring">
          <Plus aria-hidden="true" size={17} /> Log food
        </Link>
        <Link href="/nutrition#food-barcode" className={linkClass}><ScanBarcode aria-hidden="true" size={17} /> Scan barcode</Link>
        <Link href={progressCheckinHref()} className={linkClass}><Scale aria-hidden="true" size={17} /> Log weight</Link>
        <Link href={mealPlanHref} className={linkClass}><Utensils aria-hidden="true" size={17} /> Meal plan</Link>
      </nav>

      <div className="grid items-start gap-x-5 xl:grid-cols-2">
        <div>
          <TodayNutritionSummary logs={nutrition.logs} targets={activeTargets} error={!!nutrition.error} />
          <section className="mt-4 rounded-xl border border-border bg-card p-4 text-card-foreground sm:p-5" aria-labelledby="today-meal-plan">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <h2 id="today-meal-plan" className="font-semibold">Planned meals</h2>
              <Link href={mealPlanHref} className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">Open plan</Link>
            </div>
            {mealPlans.error ? (
              <p role="status" className="text-sm text-muted-foreground">Today’s plan couldn’t be loaded.</p>
            ) : mealPlans.data.length ? (
              <ul className="divide-y divide-border text-sm">
                {mealPlans.data.map((plan) => (
                  <li key={plan.id} className="flex flex-wrap items-center justify-between gap-x-3 py-2">
                    <span className="break-words">{plan.name}</span><span className="capitalize text-muted-foreground">{plan.meal_type}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nothing planned for today.</p>
            )}
            <Link href="/nutrition#favorite-foods" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">Favorite foods</Link>
          </section>
        </div>

        <div>
          <WorkoutDashboardSummary weekly={workouts.weekly} recent={workouts.recent}
            hasActiveWorkout={workouts.hasActiveWorkout} error={!!workouts.error} />
          <section className="mt-4 rounded-xl border border-border bg-card p-4 text-card-foreground sm:p-5" aria-labelledby="upcoming-training">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <h2 id="upcoming-training" className="font-semibold">Training schedule</h2>
              <Link href="/workouts#training-schedule" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">Open schedule</Link>
            </div>
            {!schedule.available ? (
              <p role="status" className="text-sm text-muted-foreground">The schedule couldn’t be loaded.</p>
            ) : upcoming.length ? (
              <ul className="divide-y divide-border text-sm">
                {upcoming.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center justify-between gap-x-3 py-2">
                    <div>
                      <p className="font-medium">{entry.kind === "rest" ? "Rest day" : entry.routine_name ?? "Workout"}</p>
                      {entry.kind !== "rest" && <p className="capitalize text-xs text-muted-foreground">{entry.status}</p>}
                    </div>
                    <time dateTime={entry.local_date} className="text-muted-foreground">
                      {entry.local_date === today ? "Today" : scheduleLabel.format(dateAtUtc(entry.local_date))}
                    </time>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nothing scheduled for the next seven days.</p>
            )}
          </section>
        </div>
      </div>

      <section aria-labelledby="overview-goals" className="mt-6 rounded-xl border border-border bg-card p-4 text-card-foreground sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h2 id="overview-goals" className="text-base font-semibold">{activeGoal ? goalLabels[activeGoal.goal_type] : "Goal progress"}</h2>
          <Link href="/progress" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">Open progress</Link>
        </div>
        <dl className="grid gap-3 min-[390px]:grid-cols-3">
          <div><dt className="text-xs text-muted-foreground">Current weight</dt><dd className="mt-1 font-semibold">{weightLabel(currentWeightKg)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">7-day weight trend</dt><dd className="mt-1 font-semibold">{recentWeights.error ? "Unavailable" : weightLabel(recentTrend)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Goal weight</dt><dd className="mt-1 font-semibold">{weightLabel(activeGoal?.target_weight_kg ?? null)}</dd></div>
        </dl>
        <Link href="/settings/profile?section=targets" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">Nutrition targets and history</Link>
      </section>
    </div>
  );
}
