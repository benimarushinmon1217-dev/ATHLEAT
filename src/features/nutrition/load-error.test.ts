import { describe, expect, it, vi } from "vitest";

import {
  getNutritionLoadErrorPresentation,
  logNutritionLoadFailure,
} from "@/features/nutrition/load-error";

describe("nutrition loading errors", () => {
  it("distinguishes food log and custom food query failures", () => {
    expect(
      getNutritionLoadErrorPresentation("food_logs", { code: "XX001" }).title,
    ).toBe("Meal history could not be loaded");
    expect(
      getNutritionLoadErrorPresentation("food_items", { code: "XX001" }).title,
    ).toBe("Saved foods could not be loaded");
  });

  it("identifies schema and RLS errors without assuming a migration is missing", () => {
    expect(
      getNutritionLoadErrorPresentation("food_logs", {
        code: "42P01",
      }).eyebrow,
    ).toBe("Database schema");
    expect(
      getNutritionLoadErrorPresentation("daily_targets", {
        code: "42501",
      }).eyebrow,
    ).toBe("Database access");
    expect(
      getNutritionLoadErrorPresentation("daily_targets", {
        code: "42703",
      }).helpText,
    ).toContain("before applying any migration");
  });

  it("logs query-specific diagnostics only in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      logNutritionLoadFailure("food_logs", {
        code: "42P01",
        message: "relation does not exist",
        details: "table lookup failed",
        hint: "check schema",
      });

      expect(error).toHaveBeenCalledWith("[nutrition] food_logs read failed", {
        code: "42P01",
        message: "relation does not exist",
        details: "table lookup failed",
        hint: "check schema",
      });
    } finally {
      error.mockRestore();
      vi.unstubAllEnvs();
    }
  });
});
