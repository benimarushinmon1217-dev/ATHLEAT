import type { SaveProfileResult } from "./actions";

const requestFailureMessage =
  "The request could not be confirmed. Check your connection and try again.";

export async function runProfileSaveSafely(
  action: () => Promise<SaveProfileResult>,
): Promise<SaveProfileResult> {
  try {
    return await action();
  } catch {
    return { ok: false, error: requestFailureMessage };
  }
}
