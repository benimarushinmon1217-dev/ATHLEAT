import { describe, expect, it } from "vitest";

import { runNutritionActionSafely } from "./nutrition-action-safety";

describe("nutrition action feedback", () => {
  it("preserves resolved action results", async () => {
    await expect(
      runNutritionActionSafely(async () => ({ ok: false, error: "Try again." })),
    ).resolves.toEqual({ ok: false, error: "Try again." });
  });

  it("turns a rejected server action into visible retry feedback", async () => {
    await expect(
      runNutritionActionSafely(async () => {
        throw new TypeError("fetch failed");
      }),
    ).resolves.toEqual({
      ok: false,
      error: "The request could not be confirmed. Check your connection and try again.",
    });
  });
});
