import { getWorkoutExerciseKey } from "./calculations";
import type { WorkoutWithExercises } from "./types";

export type ProgressionStrategy = "double" | "fixed_reps" | "fixed_load" | "manual";
type WorkingSet = { reps: number; loadLb: number | null };
export type WorkingSession = { workoutId: string; timezone: string; completedAt: number; sets: WorkingSet[] };
type ProgressionDecision = "pain" | "manual" | "insufficient" | "hold" | "recovery" | "more_reps" | "consider_load";

export function collectWorkingSessions(workouts: readonly WorkoutWithExercises[]) {
  const sessions = new Map<string, WorkingSession[]>();
  const included = new Set<string>();
  for (const workout of workouts) {
    const completedAt = workout.completed_at ? Date.parse(workout.completed_at) : NaN;
    if (workout.status !== "completed" || !Number.isFinite(completedAt) || included.has(workout.id)) continue;
    included.add(workout.id);
    const groups = new Map<string, WorkingSet[]>();
    for (const exercise of workout.exercises) {
      const key = getWorkoutExerciseKey(exercise);
      if (!key) continue;
      const sets = exercise.sets
        .filter((set) => set.completed && set.set_type === "working")
        .map((set) => ({ reps: set.repetitions, loadLb: set.load_lb }));
      if (sets.length) groups.set(key, [...groups.get(key) ?? [], ...sets]);
    }
    for (const [key, sets] of groups) {
      const recorded = sessions.get(key) ?? [];
      recorded.push({ workoutId: workout.id, timezone: workout.timezone, completedAt, sets });
      sessions.set(key, recorded);
    }
  }
  for (const recorded of sessions.values()) {
    recorded.sort((first, second) => first.completedAt - second.completedAt || first.workoutId.localeCompare(second.workoutId));
  }
  return sessions;
}

export function evaluateProgression(
  sessions: readonly Pick<WorkingSession, "sets">[],
  options: { strategy: ProgressionStrategy; targetReps: number; minimumReps?: number; pain: "unknown" | "absent" | "present" },
): ProgressionDecision {
  if (options.pain !== "absent") return "pain";
  if (options.strategy === "manual") return "manual";
  const lastThree = sessions.slice(-3);
  if (lastThree.length !== 3 || !Number.isInteger(options.targetReps) || options.targetReps < 1 || options.targetReps > 30) {
    return "insufficient";
  }
  if (
    options.strategy === "double" && options.minimumReps !== undefined &&
    (!Number.isInteger(options.minimumReps) || options.minimumReps < 1 || options.minimumReps >= options.targetReps)
  ) return "insufficient";

  const workingSets = lastThree[2].sets;
  const baselineLoad = workingSets[0]?.loadLb;
  if (!workingSets.length || lastThree.some(({ sets }) =>
    sets.length !== workingSets.length || sets.some(({ reps, loadLb }) =>
      loadLb !== baselineLoad || !Number.isInteger(reps) || reps < 1 ||
      (loadLb !== null && (!Number.isFinite(loadLb) || loadLb <= 0)),
    ),
  )) return "insufficient";

  const [first, second, latest] = lastThree.map(({ sets }) => Math.min(...sets.map(({ reps }) => reps)));
  if (first > second && second > latest) return "recovery";
  if (first > second || second > latest) return "hold";
  if (options.strategy === "double" && options.minimumReps && latest < options.minimumReps) return "hold";
  if (latest < options.targetReps) return "more_reps";
  if (
    first >= options.targetReps + (options.strategy === "fixed_reps" ? 1 : 0) &&
    typeof baselineLoad === "number" &&
    options.strategy !== "fixed_load"
  ) return "consider_load";
  return "hold";
}
