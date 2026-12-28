import { redirect } from "next/navigation";
import { connection } from "next/server";

import { AuthenticatedPageBoundary } from "@/components/layout/authenticated-page-boundary";
import { ProfileLoadError } from "@/features/profile/components/profile-load-error";
import { WorkoutTracker } from "@/features/workouts/components/workout-tracker";
import { RoutineBuilder } from "@/features/workouts/components/routine-builder";
import { loadWorkoutRoutines } from "@/features/workouts/routine-data";
import { TrainingSchedule } from "@/features/workouts/components/training-schedule";
import { loadWorkoutSchedule } from "@/features/workouts/schedule-data";
import {
  isMissingWorkoutLoadPoundsColumn,
  loadWorkoutPageData,
} from "@/features/workouts/data";
import { getWorkoutPeriodBounds, type WorkoutPeriod } from "@/domain/workouts/date-range";
import { getWorkoutWeightUnit } from "@/domain/workouts/types";
import { addCalendarDays, getLocalDateForTimeZone } from "@/lib/dates/local-date";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type WorkoutsPageProps = {
  searchParams: Promise<{ period?: string | string[]; scheduleWeek?: string | string[] }>;
};

export default function WorkoutsPage(props: WorkoutsPageProps) {
  return (
    <AuthenticatedPageBoundary>
      <WorkoutsContent {...props} />
    </AuthenticatedPageBoundary>
  );
}

async function WorkoutsContent({ searchParams }: WorkoutsPageProps) {
  await connection();
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=%2Fworkouts");

  const supabase = await createSupabaseServerClient();
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("timezone, preferred_units, onboarding_completed_at")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || !profile) {
    return (
      <ProfileLoadError message="Your profile could not be loaded. Confirm the Phase 1 migration has been applied." />
    );
  }
  if (!profile.onboarding_completed_at) redirect("/onboarding");

  const today = getLocalDateForTimeZone(new Date(), profile.timezone);
  const params = await searchParams;
  const requestedPeriod = Array.isArray(params.period)
    ? params.period[0]
    : params.period;
  const period: WorkoutPeriod =
    requestedPeriod === "month" ? "month" : "week";
  const weekParam = typeof params.scheduleWeek === "string" ? Number(params.scheduleWeek) : 0;
  const weekOffset = Number.isInteger(weekParam) ? Math.min(53, Math.max(-52, weekParam)) : 0;
  const { startDate: currentWeekStart } = getWorkoutPeriodBounds(today, profile.timezone, "week");
  const weekStart = addCalendarDays(currentWeekStart, weekOffset * 7);
  const [data, routines, schedule] = await Promise.all([
    loadWorkoutPageData(supabase, user.id, today, profile.timezone, period),
    loadWorkoutRoutines(supabase, user.id),
    loadWorkoutSchedule(supabase, user.id, weekStart, addCalendarDays(weekStart, 6), today),
  ]);
  if (data.error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[workouts] Failed to load workout data:", data.error);
    }
    if (isMissingWorkoutLoadPoundsColumn(data.error)) {
      return (
        <ProfileLoadError message="Workout data uses the previous kilogram schema. Apply migration 20261106220000_workout_loads_in_pounds.sql, then reload Training." />
      );
    }
    return (
      <ProfileLoadError message="Workout data could not be loaded. Apply the Phase 3 workout migration, then try again." />
    );
  }

  const weightUnit = getWorkoutWeightUnit(profile.preferred_units);
  return (
    <div className="app-page-enter">
      <WorkoutTracker
        exerciseLibrary={data.exerciseLibrary}
        customExercises={data.customExercises}
        activeWorkout={data.activeWorkout}
        history={data.history}
        progressionSessions={data.progressionSessions}
        progressionHistoryIncomplete={data.progressionHistoryIncomplete}
        period={period}
        weightUnit={weightUnit}
      />
      <TrainingSchedule
        key={weekStart}
        {...schedule}
        routines={routines.routines.map(({ id, name }) => ({ id, name }))}
        today={today}
        weekStart={weekStart}
        weekOffset={weekOffset}
        period={period}
        hasActiveWorkout={Boolean(data.activeWorkout)}
      />
      <RoutineBuilder
        key={weightUnit}
        {...routines}
        library={data.exerciseLibrary}
        custom={data.customExercises}
        weightUnit={weightUnit}
        hasActiveWorkout={Boolean(data.activeWorkout)}
      />
    </div>
  );
}
