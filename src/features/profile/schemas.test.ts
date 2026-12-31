import { describe, expect, it } from "vitest";

import { profileOnboardingSchema } from "@/features/profile/schemas";

function validInput() {
  return {
    displayName: "  Alex Athlete  ",
    ageYears: "32",
    timezone: "Asia/Manila",
    preferredUnits: "metric",
    height: "175",
    currentWeight: "80",
    goalType: "lose",
    targetWeight: "70",
    pacePercentPerWeek: "0.5",
    activityLevel: "moderately_active",
    calories: "2200",
    proteinG: "128",
    carbohydratesG: "260",
    fatG: "65",
    targetSource: "estimated",
  };
}

describe("profile onboarding validation", () => {
  it("normalizes valid values to canonical units and weekly pace", () => {
    const result = profileOnboardingSchema.safeParse(validInput());
    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.displayName).toBe("Alex Athlete");
    expect(result.data.currentWeightKg).toBe(80);
    expect(result.data.heightCm).toBe(175);
    expect(result.data.goalPaceKgPerWeek).toBe(0.4);
  });

  it("accepts imperial boundary values after canonical storage-precision rounding", () => {
    const result = profileOnboardingSchema.safeParse({
      ...validInput(),
      preferredUnits: "imperial",
      height: "47.244",
      currentWeight: "176.374",
      targetWeight: "154.326",
    });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.heightCm).toBe(120);
    expect(result.data.currentWeightKg).toBe(80.002);
    expect(result.data.targetWeightKg).toBe(70.001);
  });

  it("validates the goal type against current and target weight", () => {
    const input = { ...validInput(), goalType: "lose", targetWeight: "85" };
    const result = profileOnboardingSchema.safeParse(input);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === "targetWeight")).toBe(true);
    }
  });

  it("rejects invalid timezones and out-of-range measurements", () => {
    expect(
      profileOnboardingSchema.safeParse({
        ...validInput(),
        timezone: "Not/A_Timezone",
      }).success,
    ).toBe(false);
    expect(
      profileOnboardingSchema.safeParse({
        ...validInput(),
        height: "80",
      }).success,
    ).toBe(false);
  });

  it("requires macro calories to reasonably match the calorie target", () => {
    expect(
      profileOnboardingSchema.safeParse({
        ...validInput(),
        calories: "2200",
        proteinG: "20",
        carbohydratesG: "20",
        fatG: "10",
      }).success,
    ).toBe(false);
  });

  it("accepts the reported draft because its macro energy is within tolerance", () => {
    const result = profileOnboardingSchema.safeParse({
      ...validInput(),
      calories: "1900",
      proteinG: "135",
      carbohydratesG: "240",
      fatG: "60",
    });

    expect(result.success).toBe(true);
  });
});
