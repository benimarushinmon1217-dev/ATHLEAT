import type { CheckinActionResult } from "./checkin-actions";

const requestFailureMessage =
  "The request could not be confirmed. Check your connection and try again.";

export async function runCheckinActionSafely(
  action: () => Promise<CheckinActionResult>,
): Promise<CheckinActionResult> {
  try {
    return await action();
  } catch {
    return { ok: false, error: requestFailureMessage };
  }
}
