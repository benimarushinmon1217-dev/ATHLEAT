import { describe, expect, it } from "vitest";

import {
  calculateMacroCalories,
  estimateNutritionTargets,
} from "@/domain/goals/nutrition-targets";

const baseInputs = {
  ageYears: 32,
  heightCm: 175,
  currentWeightKg: 80,
  activityLevel: "moderately_active" as const,
  goalType: "maintain" as const,
  goalPaceKgPerWeek: 0,
};

describe("estimateNutritionTargets", () => {
  it("uses the documented deterministic maintenance estimate", () => {
    const result = estimateNutritionTargets(baseInputs);
    const expectedBmr = 10 * 80 + 6.25 * 175 - 5 * 32 - 78.5;

    expect(result.estimatedMaintenanceCalories).toBe(
      Math.round(expectedBmr * 1.55),
    );
    expect(result.calories).toBe(result.estimatedMaintenanceCalories);
    expect(result.goalAdjustmentCalories).toBe(0);
  });

  it("applies goal pace as a deterministic weekly calorie adjustment", () => {
    const maintenance = estimateNutritionTargets(baseInputs);
    const loss = estimateNutritionTargets({
      ...baseInputs,
      goalType: "lose",
      goalPaceKgPerWeek: 0.4,
    });
    const gain = estimateNutritionTargets({
      ...baseInputs,
      goalType: "gain",
      goalPaceKgPerWeek: 0.4,
    });

    expect(loss.calories).toBeLessThan(maintenance.calories);
    expect(gain.calories).toBeGreaterThan(maintenance.calories);
    expect(loss.goalAdjustmentCalories).toBe(-440);
    expect(gain.goalAdjustmentCalories).toBe(440);
  });

  it("keeps the macro calorie sum close to the calorie target", () => {
    const targets = estimateNutritionTargets(baseInputs);
    expect(
      Math.abs(calculateMacroCalories(targets) - targets.calories),
    ).toBeLessThanOrEqual(8);
  });

  it("applies only the documented technical minimum to unusually low estimates", () => {
    const targets = estimateNutritionTargets({
      ageYears: 100,
      heightCm: 120,
      currentWeightKg: 30,
      activityLevel: "sedentary",
      goalType: "lose",
      goalPaceKgPerWeek: 0.2,
    });
    expect(targets.calories).toBe(1000);
    expect(
      Math.abs(calculateMacroCalories(targets) - targets.calories),
    ).toBeLessThanOrEqual(8);
  });

  it("keeps unusually high estimates within the supported target range", () => {
    const targets = estimateNutritionTargets({
      ageYears: 18,
      heightCm: 230,
      currentWeightKg: 350,
      activityLevel: "extremely_active",
      goalType: "gain",
      goalPaceKgPerWeek: 2.45,
    });

    expect(targets.calories).toBe(10000);
    expect(
      Math.abs(calculateMacroCalories(targets) - targets.calories),
    ).toBeLessThanOrEqual(8);
  });
});
