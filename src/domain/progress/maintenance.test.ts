import { describe, expect, it } from "vitest";

import { estimateRecordedMaintenance } from "@/domain/progress/maintenance";

type Inputs = Parameters<typeof estimateRecordedMaintenance>[0];

function loggedWeeks(weeklyCalories: number[]): Inputs["weeklyFoodRecords"] {
  return weeklyCalories.map((calories) =>
    Array.from({ length: 7 }, () => ({
      calories,
      hasLogs: true,
      hasEstimatedCalories: false,
    })),
  );
}

function estimate(overrides: Partial<Inputs> = {}) {
  return estimateRecordedMaintenance({
    profileEstimate: 2400,
    weeklyWeightAverages: [80, 80.2, 80.1, 80.3],
    weeklyFoodRecords: loggedWeeks([2240, 2270, 2360, 2400]),
    ...overrides,
  });
}

describe("recorded maintenance estimate", () => {
  it("uses equally weighted days with stable weekly weight and rounds the result", () => {
    expect(estimate()).toEqual({
      status: "available",
      caloriesPerDay: 2300,
      weeklyAverageRange: [2200, 2400],
    });
  });

  it("requires a valid existing profile formula and four supported weekly weights", () => {
    expect(estimate({ profileEstimate: null }).status).toBe("profile_required");
    expect(estimate({ profileEstimate: Infinity }).status).toBe("profile_required");
    expect(estimate({ profileEstimate: 500 }).status).toBe("profile_required");
    expect(estimate({ weeklyWeightAverages: [80, null, 80.1, 80] }).status).toBe("weight_coverage");
    expect(estimate({ weeklyWeightAverages: [80, 0, 80.1, 80] }).status).toBe("weight_coverage");
    expect(estimate({ weeklyWeightAverages: [80, 80.1, 80.2, 80, null] }).status).toBe("weight_coverage");
  });

  it("rejects sustained weight changes and temporary swings within the window", () => {
    expect(estimate({ weeklyWeightAverages: [80, 79.5, 79, 78.5] }).status).toBe("unstable_weight");
    expect(estimate({ weeklyWeightAverages: [80, 79, 80, 80] }).status).toBe("unstable_weight");
  });

  it("requires records with known, non-estimated calorie values on all 28 days", () => {
    const weeks = loggedWeeks([2250, 2300, 2350, 2400]);
    expect(estimate({ weeklyFoodRecords: weeks.slice(0, 3) }).status).toBe("food_coverage");
    for (const missingDay of [
      undefined,
      { calories: null, hasLogs: true },
      { calories: 2250, hasLogs: false },
      { calories: 2250, hasLogs: true, hasEstimatedCalories: true },
      { calories: NaN, hasLogs: true },
    ]) {
      weeks[0]![0] = missingDay;
      expect(estimate({ weeklyFoodRecords: weeks }).status).toBe("food_coverage");
    }
  });

  it("withholds extreme or inconsistent intake instead of clipping a calculated result", () => {
    expect(estimate({ weeklyFoodRecords: loggedWeeks([1700, 1700, 1700, 1700]) }).status)
      .toBe("inconsistent_intake");
    expect(estimate({ weeklyFoodRecords: loggedWeeks([2100, 2300, 2500, 2700]) }).status)
      .toBe("inconsistent_intake");
    expect(estimate({
      profileEstimate: 1100,
      weeklyFoodRecords: loggedWeeks([900, 900, 900, 900]),
    }).status).toBe("inconsistent_intake");
    const weeks = loggedWeeks([2250, 2300, 2350, 2400]);
    weeks[0]![0] = { calories: 6190, hasLogs: true };
    expect(estimate({ weeklyFoodRecords: weeks }).status).toBe("inconsistent_intake");
  });
});
