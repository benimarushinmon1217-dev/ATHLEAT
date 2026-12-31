import { describe, expect, it } from "vitest";

import { profileRecordsToFormValues } from "@/features/profile/defaults";
import type {
  DailyTargetRecord,
  GoalRecord,
  ProfileRecords,
} from "@/features/profile/form-types";
import { profileOnboardingSchema } from "@/features/profile/schemas";

const profile: ProfileRecords = {
  id: "00000000-0000-4000-8000-000000000001",
  display_name: "Alex",
  age_years: 32,
  height_cm: 175,
  timezone: "Asia/Manila",
  preferred_units: "imperial",
  onboarding_completed_at: "2026-01-01T00:00:00Z",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const goal: GoalRecord = {
  id: "00000000-0000-4000-8000-000000000002",
  user_id: profile.id,
  goal_type: "lose",
  current_weight_kg: 80,
  target_weight_kg: 70,
  goal_pace_kg_per_week: 0.4,
  activity_level: "moderately_active",
  effective_from: "2026-01-01T00:00:00Z",
  effective_to: null,
  created_at: "2026-01-01T00:00:00Z",
};

const targets: DailyTargetRecord = {
  id: "00000000-0000-4000-8000-000000000003",
  user_id: profile.id,
  calories: 2200,
  protein_g: 128,
  carbohydrates_g: 260,
  fat_g: 65,
  source: "manual",
  calculation_method: "athleat-average-mifflin-v1",
  calculation_inputs: {},
  effective_from: "2026-01-01T00:00:00Z",
  effective_to: null,
  created_at: "2026-01-01T00:00:00Z",
};

describe("profileRecordsToFormValues", () => {
  it("hydrates edits from canonical measurements and the active goal/targets", () => {
    const values = profileRecordsToFormValues({
      profile,
      currentWeightKg: 80,
      goal,
      targets,
    });

    expect(values.displayName).toBe("Alex");
    expect(values.ageYears).toBe("32");
    expect(values.preferredUnits).toBe("imperial");
    expect(values.height).toBe("68.898");
    expect(values.currentWeight).toBe("176.370");
    expect(values.targetWeight).toBe("154.324");
    expect(values.goalType).toBe("lose");
    expect(values.activityLevel).toBe("moderately_active");
    expect(values.calories).toBe("2200");
    expect(values.targetSource).toBe("manual");
  });

  it("hydrates canonical settings values to imperial precision that survives parsing", () => {
    const values = profileRecordsToFormValues({
      profile: { ...profile, height_cm: 120 },
      currentWeightKg: 80.002,
      goal: { ...goal, current_weight_kg: 80.002, target_weight_kg: 70.001 },
      targets,
    });

    expect(values).toMatchObject({
      preferredUnits: "imperial",
      height: "47.244",
      currentWeight: "176.374",
      targetWeight: "154.326",
    });
    const parsed = profileOnboardingSchema.safeParse(values);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.heightCm).toBe(120);
    expect(parsed.data.currentWeightKg).toBe(80.002);
    expect(parsed.data.targetWeightKg).toBe(70.001);
  });

  it("provides an empty profile baseline and uses the supplied timezone fallback", () => {
    const values = profileRecordsToFormValues({
      profile: null,
      currentWeightKg: null,
      goal: null,
      targets: null,
    });

    expect(values.timezone).toBe("Asia/Manila");
    expect(values.preferredUnits).toBe("metric");
    expect(values.displayName).toBe("");
    expect(values.currentWeight).toBe("");
  });
});
