import { describe, expect, it } from "vitest";

import { runWorkoutActionSafely } from "./workout-action-safety";

describe("workout action feedback", () => {
  it("preserves a normal action result", async () => {
    await expect(
      runWorkoutActionSafely(async () => ({ ok: true, data: { id: "workout-1" } })),
    ).resolves.toEqual({ ok: true, data: { id: "workout-1" } });
  });

  it("turns a rejected server action into visible retry feedback", async () => {
    await expect(
      runWorkoutActionSafely(async () => {
        throw new TypeError("fetch failed");
      }),
    ).resolves.toEqual({
      ok: false,
      error: "The request could not be confirmed. Check your connection and try again.",
    });
  });
});
