import type { WorkoutActionResult } from "@/features/workouts/actions";

const requestFailureMessage =
  "The request could not be confirmed. Check your connection and try again.";

export async function runWorkoutActionSafely<T>(
  action: () => Promise<WorkoutActionResult<T>>,
): Promise<WorkoutActionResult<T>> {
  try {
    return await action();
  } catch {
    return { ok: false, error: requestFailureMessage };
  }
}
