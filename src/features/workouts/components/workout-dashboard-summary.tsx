import Link from "next/link";

import { getWorkoutDurationSeconds, summarizeWorkouts } from "@/domain/workouts/calculations";
import type { WorkoutWithExercises } from "@/domain/workouts/types";

function durationLabel(seconds: number | null) {
  if (seconds === null) return "In progress";
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60
    ? `${Math.floor(minutes / 60)} hr ${minutes % 60} min`
    : `${minutes} min`;
}

function localDateLabel(instant: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    dateStyle: "medium",
  }).format(new Date(instant));
}

export function WorkoutDashboardSummary({
  weekly,
  recent,
  hasActiveWorkout,
  error,
}: {
  weekly: WorkoutWithExercises[];
  recent: WorkoutWithExercises | null;
  hasActiveWorkout: boolean;
  error: boolean;
}) {
  const summary = summarizeWorkouts(weekly);
  return (
    <section
      aria-labelledby="workout-dashboard-heading"
      className="app-panel mt-8 rounded-xl border border-border bg-card p-4 text-card-foreground sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Training</p>
          <h2
            id="workout-dashboard-heading"
            className="mt-1 text-lg font-semibold"
          >
            {error ? "Workout summary unavailable" : "Recent activity"}
          </h2>
        </div>
        <Link
          href={workoutsHref(hasActiveWorkout, error)}
          className="app-action-link inline-flex min-h-11 items-center rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring"
        >
          {error ? "Open workouts" : hasActiveWorkout ? "Resume workout" : "Start workout"}
        </Link>
      </div>
      {error ? (
        <p role="status" className="mt-4 text-sm text-slate-600">
          Workout history could not be loaded. Open Training to retry.
        </p>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">This local week</p>
            <p className="mt-1 text-2xl font-semibold text-midnight">
              {summary.workoutsCompleted}
            </p>
            <p className="text-xs text-slate-600">
              {summary.workoutsCompleted === 1 ? "workout" : "workouts"} completed
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Last training session</p>
            {recent ? (
              <>
                <p className="mt-1 truncate text-sm font-semibold text-midnight">
                  {recent.name}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {localDateLabel(
                    recent.completed_at ?? recent.started_at,
                    recent.timezone,
                  )}
                  {" · "}
                  {durationLabel(
                    getWorkoutDurationSeconds(
                      recent.started_at,
                      recent.completed_at,
                    ),
                  )}
                </p>
              </>
            ) : (
              <p className="mt-1 text-sm text-slate-600">
                No workouts recorded yet.
              </p>
            )}
          </div>
          <div>
            <p className="text-xs text-slate-500">Recent training</p>
            {recent ? (
              <p className="mt-1 text-sm font-medium text-deep-ocean">
                {recent.exercises.length} exercises ·{" "}
                {summarizeWorkouts([recent]).completedSets} completed sets
              </p>
            ) : (
              <p className="mt-1 text-sm text-slate-600">
                Your completed sets will appear here.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function workoutsHref(hasActiveWorkout: boolean, error: boolean) {
  if (error) return "/workouts";
  return hasActiveWorkout ? "/workouts#active-workout-heading" : "/workouts#start-workout-name";
}
