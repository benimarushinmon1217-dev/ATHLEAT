import type { NutritionActionResult } from "./actions";

const requestFailureMessage =
  "The request could not be confirmed. Check your connection and try again.";

export async function runNutritionActionSafely<T>(
  action: () => Promise<NutritionActionResult<T>>,
): Promise<NutritionActionResult<T>> {
  try {
    return await action();
  } catch {
    return { ok: false, error: requestFailureMessage };
  }
}
