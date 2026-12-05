import type {
  ExerciseProgress,
  WorkoutExerciseRecord,
  WorkoutSetRecord,
  WorkoutSummary,
  WorkoutWithExercises,
} from "@/domain/workouts/types";

export const POUNDS_PER_KILOGRAM = 2.2046226218;

export function getWorkoutDurationSeconds(
  startedAt: string,
  completedAt: string | null,
) {
  if (!completedAt) return null;
  const duration = Math.floor(
    (Date.parse(completedAt) - Date.parse(startedAt)) / 1000,
  );
  return Number.isFinite(duration) ? Math.max(0, duration) : null;
}

export function calculateCompletedSetMetrics(sets: WorkoutSetRecord[]) {
  return sets.reduce(
    (total, set) => {
      if (!set.completed) return total;
      if (!Number.isInteger(set.repetitions) || set.repetitions < 1) {
        throw new RangeError("Completed workout repetitions must be a positive integer.");
      }
      total.completedSets += 1;
      total.repetitions += set.repetitions;
      if (set.load_lb === null) {
        total.bodyweightSets += 1;
      } else {
        if (!Number.isFinite(set.load_lb) || set.load_lb < 0) {
          throw new RangeError("Workout external load must be a finite, nonnegative pounds value.");
        }
        total.externalLoadVolumeLb += set.repetitions * set.load_lb;
      }
      return total;
    },
    {
      completedSets: 0,
      repetitions: 0,
      externalLoadVolumeLb: 0,
      bodyweightSets: 0,
    },
  );
}

export function summarizeWorkouts(
  workouts: WorkoutWithExercises[],
): WorkoutSummary {
  return workouts.reduce<WorkoutSummary>(
    (summary, workout) => {
      if (workout.status !== "completed" || workout.completed_at === null) {
        return summary;
      }
      summary.workoutsCompleted += 1;
      summary.durationSeconds +=
        getWorkoutDurationSeconds(workout.started_at, workout.completed_at) ?? 0;
      for (const exercise of workout.exercises) {
        const metrics = calculateCompletedSetMetrics(exercise.sets);
        summary.completedSets += metrics.completedSets;
        summary.repetitions += metrics.repetitions;
        summary.externalLoadVolumeLb += metrics.externalLoadVolumeLb;
        summary.bodyweightSets += metrics.bodyweightSets;
      }
      return summary;
    },
    {
      workoutsCompleted: 0,
      completedSets: 0,
      repetitions: 0,
      externalLoadVolumeLb: 0,
      bodyweightSets: 0,
      durationSeconds: 0,
    },
  );
}

export function getExerciseProgress(
  workouts: WorkoutWithExercises[],
): ExerciseProgress[] {
  const progressByWorkoutAndExercise = new Map<string, ExerciseProgress>();
  for (const workout of workouts) {
    if (workout.status !== "completed" || !workout.completed_at) continue;
    for (const exercise of workout.exercises) {
      const completedSets = exercise.sets.filter((set) => set.completed);
      if (!completedSets.length) continue;
      const key = getWorkoutExerciseKey(exercise) ?? `historical:${exercise.id}`;
      const progressKey = `${workout.id}:${key}`;
      const loads = completedSets.flatMap((set) =>
        set.load_lb === null ? [] : [set.load_lb],
      );
      const metrics = calculateCompletedSetMetrics(completedSets);
      const existing = progressByWorkoutAndExercise.get(progressKey);
      progressByWorkoutAndExercise.set(progressKey, {
        key,
        name: exercise.exercise_name_snapshot,
        date: workout.completed_at,
        timezone: workout.timezone,
        bestLoadLb:
          loads.length === 0
            ? existing?.bestLoadLb ?? null
            : Math.max(existing?.bestLoadLb ?? 0, ...loads),
        repetitions: (existing?.repetitions ?? 0) + metrics.repetitions,
        externalLoadVolumeLb:
          (existing?.externalLoadVolumeLb ?? 0) +
          metrics.externalLoadVolumeLb,
        bodyweightSets:
          (existing?.bodyweightSets ?? 0) + metrics.bodyweightSets,
      });
    }
  }
  const progress = [...progressByWorkoutAndExercise.values()];
  return progress.sort(
    (left, right) => Date.parse(left.date) - Date.parse(right.date),
  );
}

export function getWorkoutExerciseKey(exercise: WorkoutExerciseRecord) {
  if (exercise.exercise_library_id) return `library:${exercise.exercise_library_id}`;
  if (exercise.custom_exercise_id) return `custom:${exercise.custom_exercise_id}`;
  return null;
}

export function getPreviousExerciseSets(
  workouts: WorkoutWithExercises[],
  before: string,
) {
  const previous = new Map<
    string,
    { workoutId: string; date: string; timezone: string; sets: WorkoutSetRecord[] }
  >();

  for (const workout of workouts) {
    if (
      workout.status !== "completed" ||
      !workout.completed_at ||
      Date.parse(workout.completed_at) > Date.parse(before)
    ) {
      continue;
    }
    for (const exercise of workout.exercises) {
      const key = getWorkoutExerciseKey(exercise);
      if (!key) continue;
      const sets = exercise.sets
        .filter((set) => set.completed)
        .sort((left, right) => left.set_number - right.set_number);
      if (!sets.length) continue;
      const existing = previous.get(key);
      if (existing?.workoutId === workout.id) {
        existing.sets.push(...sets);
        continue;
      }
      if (existing && Date.parse(existing.date) >= Date.parse(workout.completed_at)) {
        continue;
      }
      previous.set(key, {
        workoutId: workout.id,
        date: workout.completed_at,
        timezone: workout.timezone,
        sets,
      });
    }
  }
  return previous;
}

export function getRestSecondsRemaining(endsAtMs: number, nowMs: number) {
  return Math.max(0, Math.ceil((endsAtMs - nowMs) / 1000));
}

export function getRestEndTimestamp(durationSeconds: number, nowMs: number) {
  if (
    !Number.isInteger(durationSeconds) ||
    durationSeconds < 15 ||
    durationSeconds > 600 ||
    !Number.isFinite(nowMs)
  ) {
    throw new RangeError("Rest duration must be between 15 and 600 seconds.");
  }
  return nowMs + durationSeconds * 1000;
}

export function getPausedRestMilliseconds(endsAtMs: number, nowMs: number) {
  return Math.max(0, endsAtMs - nowMs);
}

export function getResumedRestEndTimestamp(
  pausedMilliseconds: number,
  nowMs: number,
) {
  return nowMs + Math.max(0, pausedMilliseconds);
}

export function getLoadInPounds(value: number, unit: "kg" | "lb") {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError("Workout load must be a finite, nonnegative value.");
  }
  const pounds = unit === "kg" ? value * POUNDS_PER_KILOGRAM : value;
  return Math.round((pounds + Number.EPSILON) * 1000) / 1000;
}

export function getLoadInUnit(valueLb: number, unit: "kg" | "lb") {
  if (!Number.isFinite(valueLb) || valueLb < 0) {
    throw new RangeError("Workout load must be a finite, nonnegative pounds value.");
  }
  return unit === "kg" ? valueLb / POUNDS_PER_KILOGRAM : valueLb;
}

export function getVolumeInUnit(volumeLbReps: number, unit: "kg" | "lb") {
  if (!Number.isFinite(volumeLbReps) || volumeLbReps < 0) {
    throw new RangeError("Workout volume must be a finite, nonnegative pounds value.");
  }
  return unit === "kg" ? volumeLbReps / POUNDS_PER_KILOGRAM : volumeLbReps;
}
