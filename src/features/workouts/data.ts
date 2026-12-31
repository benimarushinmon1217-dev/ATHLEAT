import { getWorkoutPeriodBounds, type WorkoutPeriod } from "@/domain/workouts/date-range";
import { collectWorkingSessions } from "@/domain/workouts/progression";
import type {
  CustomExerciseRecord,
  ExerciseLibraryRecord,
  WorkoutExerciseRecord,
  WorkoutRecord,
  WorkoutSetRecord,
  WorkoutWithExercises,
} from "@/domain/workouts/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { fetchAllInIdBatches, fetchAllPages } from "@/lib/supabase/paginated-read";

const PROGRESSION_WORKOUT_LIMIT = 50;

export function hasValidWorkoutSetData(sets: readonly WorkoutSetRecord[]) {
  return !sets.some(
    (set) =>
      !Number.isInteger(set.repetitions) ||
      set.repetitions < 1 ||
      (set.load_lb !== null &&
        (!Number.isFinite(set.load_lb) || set.load_lb < 0)),
  );
}

async function loadWorkoutDetails(
  supabase: SupabaseClient<Database>,
  userId: string,
  workouts: WorkoutRecord[],
) {
  if (!workouts.length) return { workouts: [], error: null };
  const workoutIds = workouts.map((workout) => workout.id);
  const exerciseResult = await fetchAllInIdBatches(
    workoutIds,
    (ids, from, to) =>
      supabase
        .from("workout_exercises")
        .select("*")
        .eq("user_id", userId)
        .in("workout_id", [...ids])
        .order("position", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to),
  );
  if (exerciseResult.error) return { workouts: [], error: exerciseResult.error };

  const exercises = (exerciseResult.data ?? []) as WorkoutExerciseRecord[];
  const exerciseIds = exercises.map((exercise) => exercise.id);
  const setResult = await fetchAllInIdBatches(
    exerciseIds,
    (ids, from, to) =>
      supabase
        .from("workout_sets")
        .select(
          "id,user_id,workout_exercise_id,set_number,repetitions,load_lb,set_type,completed,notes,created_at,updated_at",
        )
        .eq("user_id", userId)
        .in("workout_exercise_id", [...ids])
        .order("set_number", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to),
  );
  if (setResult.error) return { workouts: [], error: setResult.error };
  const sets = (setResult.data ?? []) as WorkoutSetRecord[];
  if (!hasValidWorkoutSetData(sets)) {
    return {
      workouts: [],
      error: new Error(
        "Workout set data contains a missing or invalid canonical pounds load.",
      ),
    };
  }

  return {
    workouts: workouts.map((workout) => ({
      ...workout,
      exercises: exercises
        .filter((exercise) => exercise.workout_id === workout.id)
        .map((exercise) => ({
          ...exercise,
          sets: sets.filter((set) => set.workout_exercise_id === exercise.id),
        })),
    })) as WorkoutWithExercises[],
    error: null,
  };
}

export function isMissingWorkoutLoadPoundsColumn(error: {
  code?: string;
  message?: string;
}) {
  const mentionsLoadColumn = error.message?.includes("load_lb") ?? false;
  return (
    mentionsLoadColumn &&
    (error.code === "42703" ||
      error.code === "PGRST204" ||
      /column .*load_lb.* does not exist|could not find .*load_lb/i.test(
        error.message ?? "",
      ))
  );
}

export async function loadWorkoutPageData(
  supabase: SupabaseClient<Database>,
  userId: string,
  localDate: string,
  timeZone: string,
  period: WorkoutPeriod,
) {
  const bounds = getWorkoutPeriodBounds(localDate, timeZone, period);
  const [libraryResult, customResult, activeResult, historyResult, progressionResult] =
    await Promise.all([
      fetchAllPages((from, to) =>
        supabase
          .from("exercise_library")
          .select("*")
          .order("name", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      ),
      fetchAllPages((from, to) =>
        supabase
          .from("custom_exercises")
          .select("*")
          .eq("user_id", userId)
          .order("name", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      ),
      supabase
        .from("workouts")
        .select("*")
        .eq("user_id", userId)
        .eq("status", "in_progress")
        .maybeSingle(),
      fetchAllPages((from, to) =>
        supabase
          .from("workouts")
          .select("*")
          .eq("user_id", userId)
          .eq("status", "completed")
          .gte("completed_at", bounds.start.toISOString())
          .lt("completed_at", bounds.end.toISOString())
          .order("completed_at", { ascending: false })
          .order("id", { ascending: false })
          .range(from, to),
      ),
      // The extra row reveals whether the bounded advice history was truncated.
      supabase
        .from("workouts")
        .select("*")
        .eq("user_id", userId)
        .eq("status", "completed")
        .order("completed_at", { ascending: false })
        .limit(PROGRESSION_WORKOUT_LIMIT + 1),
    ]);

  const error =
    libraryResult.error ??
    customResult.error ??
    activeResult.error ??
    historyResult.error;
  if (error) {
    return {
      exerciseLibrary: [] as ExerciseLibraryRecord[],
      customExercises: [] as CustomExerciseRecord[],
      activeWorkout: null,
      history: [] as WorkoutWithExercises[],
      progressionSessions: [],
      progressionHistoryIncomplete: false,
      error,
    };
  }

  const historyWorkouts = (historyResult.data ?? []) as WorkoutRecord[];
  const progressionCandidates = (progressionResult.data ?? []) as WorkoutRecord[];
  const progressionHistoryTruncated =
    progressionCandidates.length > PROGRESSION_WORKOUT_LIMIT;
  const progressionWorkouts = progressionCandidates.slice(
    0,
    PROGRESSION_WORKOUT_LIMIT,
  );
  const historyIds = new Set(historyWorkouts.map((workout) => workout.id));
  const olderProgressionWorkouts = progressionWorkouts.filter(
    (workout) => !historyIds.has(workout.id),
  );
  const [activeDetails, historyDetails, progressionDetails] = await Promise.all([
    loadWorkoutDetails(
      supabase,
      userId,
      activeResult.data ? [activeResult.data as WorkoutRecord] : [],
    ),
    loadWorkoutDetails(
      supabase,
      userId,
      historyWorkouts,
    ),
    loadWorkoutDetails(
      supabase,
      userId,
      olderProgressionWorkouts,
    ),
  ]);
  const detailsById = new Map(
    [...historyDetails.workouts, ...progressionDetails.workouts].map(
      (workout) => [workout.id, workout],
    ),
  );
  const progressionHistory = progressionWorkouts.flatMap((workout) => {
    const details = detailsById.get(workout.id);
    return details ? [details] : [];
  });
  return {
    exerciseLibrary: (libraryResult.data ?? []) as ExerciseLibraryRecord[],
    customExercises: (customResult.data ?? []) as CustomExerciseRecord[],
    activeWorkout: activeDetails.workouts[0] ?? null,
    history: historyDetails.workouts,
    progressionSessions: Array.from(
      collectWorkingSessions(progressionHistory).entries(),
    ),
    progressionHistoryIncomplete:
      progressionHistoryTruncated ||
      Boolean(progressionResult.error || progressionDetails.error),
    error: activeDetails.error ?? historyDetails.error,
  };
}

export async function loadWorkoutDashboardData(
  supabase: SupabaseClient<Database>,
  userId: string,
  localDate: string,
  timeZone: string,
) {
  const week = getWorkoutPeriodBounds(localDate, timeZone, "week");
  const [weekResult, recentResult, activeResult] = await Promise.all([
    fetchAllPages((from, to) =>
      supabase
        .from("workouts")
        .select("*")
        .eq("user_id", userId)
        .eq("status", "completed")
        .gte("completed_at", week.start.toISOString())
        .lt("completed_at", week.end.toISOString())
        .order("completed_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to),
    ),
    supabase
      .from("workouts")
      .select("*")
      .eq("user_id", userId)
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1),
    supabase
      .from("workouts")
      .select("id")
      .eq("user_id", userId)
      .eq("status", "in_progress")
      .maybeSingle(),
  ]);
  const error = weekResult.error ?? recentResult.error ?? activeResult.error;
  if (error) {
    return { weekly: [], recent: null, hasActiveWorkout: false, error };
  }
  const weekWorkouts = (weekResult.data ?? []) as WorkoutRecord[];
  const recentWorkout = (recentResult.data ?? [])[0] as
    | WorkoutRecord
    | undefined;
  const [weeklyDetails, recentDetails] = await Promise.all([
    loadWorkoutDetails(supabase, userId, weekWorkouts),
    loadWorkoutDetails(
      supabase,
      userId,
      recentWorkout ? [recentWorkout] : [],
    ),
  ]);
  return {
    weekly: weeklyDetails.workouts,
    recent: recentDetails.workouts[0] ?? null,
    hasActiveWorkout: !!activeResult.data,
    error: weeklyDetails.error ?? recentDetails.error,
  };
}
