import { describe, expect, it } from "vitest";

import { assessGoalTrend } from "@/domain/progress/adaptive-goals";
import { addCalendarDays } from "@/lib/dates/local-date";
import type { ProgressNutritionDay } from "@/domain/progress/analytics";

const today = "2026-12-05";
const goal = { goal_type: "lose", current_weight_kg: 80, target_weight_kg: 77 } as const;

function weightHistory(weeklyWeights: number[]) {
  return weeklyWeights.flatMap((valueKg, week) =>
    [0, 2, 5].map((day) => ({
      date: addCalendarDays(today, -28 + week * 7 + day),
      valueKg,
    })),
  );
}

function nutritionDay(day: number, calories: number | null): ProgressNutritionDay {
  return {
    date: addCalendarDays(today, day),
    calories,
    hasLogs: true,
    proteinG: null,
    carbohydratesG: null,
    fatG: null,
    targetCalories: 2000,
    targetProteinG: null,
  };
}

function assess(
  weeklyWeights: number[],
  overrides: Partial<Parameters<typeof assessGoalTrend>[0]> = {},
) {
  return assessGoalTrend({
    today,
    goal,
    goalStartDate: addCalendarDays(today, -28),
    weightHistory: weightHistory(weeklyWeights),
    nutritionDays: [],
    ...overrides,
  });
}

describe("goal trajectory insights", () => {
  it("uses distinct local recording days and excludes the current incomplete day", () => {
    const rows = weightHistory([80, 79.5, 79, 78.5]);
    const result = assess([], {
      weightHistory: [
        ...rows,
        { date: rows.at(-1)!.date, valueKg: 78.5 },
        { date: today, valueKg: 82 },
      ],
    });
    expect(result).toMatchObject({
      latestAverageKg: 78.5,
      lastWeekChangeKg: -0.5,
      weeklyTrendKg: -0.5,
      weightDaysByWeek: [3, 3, 3, 3],
      trajectory: "toward",
      projectedWeeks: 3,
    });
  });

  it("withholds trajectory when any weekly average is missing or the goal is newer", () => {
    expect(assess([80, 79.5, 79])).toMatchObject({
      latestAverageKg: null,
      weeklyTrendKg: null,
      trajectory: null,
      possiblePlateau: false,
      projectedWeeks: null,
    });
    expect(assess([80, 79.5, 79, 78.5], { goalStartDate: today })).toMatchObject({
      weeklyTrendKg: -0.5,
      trajectory: null,
      projectedWeeks: null,
    });
  });

  it("labels four weeks of small changes as a possible plateau only for an unmet directional goal", () => {
    expect(assess([80, 80.1, 79.9, 80.2])).toMatchObject({
      possiblePlateau: true,
      projectedWeeks: null,
    });
    expect(assess([80, 80.1, 79.9, 80.2], {
      goal: { ...goal, goal_type: "maintain" },
    }).possiblePlateau).toBe(false);
    expect(assess([77.1, 76.9, 77.1, 76.9]).trajectory).toBe("at_target");
  });

  it("withholds projections for rapid, inconsistent, or distant changes", () => {
    expect(assess([83, 82, 81, 80]).projectedWeeks).toBeNull();
    expect(assess([80, 79.5, 80, 79.5]).projectedWeeks).toBeNull();
    expect(assess([83, 82.6, 82.2, 81.8], {
      goal: { ...goal, target_weight_kg: 73 },
    }).projectedWeeks).toBeNull();
  });

  it("reports sparse and unknown calorie data without counting it as target adherence", () => {
    const fiveDaysPerWeek = Array.from({ length: 4 }, (_, week) =>
      Array.from({ length: 5 }, (_, day) => nutritionDay(-28 + week * 7 + day, 1920)),
    ).flat();
    expect(assess([], { nutritionDays: fiveDaysPerWeek })).toMatchObject({
      recordedCalorieDays: 20,
      hasNutritionCoverage: true,
    });
    expect(assess([], {
      nutritionDays: [
        ...fiveDaysPerWeek.slice(1),
        nutritionDay(-28, null),
        nutritionDay(0, 2000),
      ],
    })).toMatchObject({ recordedCalorieDays: 19, hasNutritionCoverage: false });
  });

  it("requires a stable target and comparable calorie records across every week before prompting review", () => {
    const nutritionDays = Array.from({ length: 28 }, (_, day) =>
      nutritionDay(day - 28, day % 7 < 5 ? 2000 : null),
    );
    const stable = assess([80, 80.1, 79.9, 80.2], { nutritionDays });
    expect(stable).toMatchObject({
      comparableCalorieDays: 20,
      withinTargetDays: 20,
      promptTargetReview: true,
    });
    const changedTargets = nutritionDays.map((day, index) => ({
      ...day,
      targetCalories: index < 14 ? 1900 : 2000,
    }));
    expect(assess([80, 80.1, 79.9, 80.2], {
      nutritionDays: changedTargets,
    }).promptTargetReview).toBe(false);
  });

  it("pairs four stable weight averages with calorie records from the same 28 completed days", () => {
    const nutritionDays = Array.from({ length: 28 }, (_, day) =>
      nutritionDay(day - 28, 2050),
    );
    expect(assess([80, 80.1, 79.9, 80.2], {
      profileMaintenanceCalories: 2200,
      nutritionDays: [...nutritionDays, nutritionDay(0, 9000)],
    }).maintenance).toEqual({
      status: "available",
      caloriesPerDay: 2100,
      weeklyAverageRange: [2000, 2100],
    });
  });
});
