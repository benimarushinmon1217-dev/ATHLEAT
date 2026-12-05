import { describe, expect, it } from "vitest";

import { getDashboardTargetValues } from "@/features/profile/target-display";
import { profileRecordsToFormValues } from "@/features/profile/defaults";
import type {
  DailyTargetRecord,
  GoalRecord,
  ProfileRecords,
} from "@/features/profile/form-types";

const manualTarget: DailyTargetRecord = {
  id: "00000000-0000-4000-8000-000000000003",
  user_id: "00000000-0000-4000-8000-000000000001",
  calories: 1900,
  protein_g: 135,
  carbohydrates_g: 240,
  fat_g: 60,
  source: "manual",
  calculation_method: "athleat-average-mifflin-v1",
  calculation_inputs: {},
  effective_from: "2026-11-06T10:00:00Z",
  effective_to: null,
  created_at: "2026-11-06T10:00:00Z",
};
const profile: ProfileRecords = {
  id: manualTarget.user_id,
  display_name: "Alex",
  age_years: 32,
  height_cm: 175,
  timezone: "Asia/Manila",
  preferred_units: "metric",
  onboarding_completed_at: "2026-11-06T10:00:00Z",
  created_at: "2026-11-06T10:00:00Z",
  updated_at: "2026-11-06T10:00:00Z",
};
const goal: GoalRecord = {
  id: "00000000-0000-4000-8000-000000000004",
  user_id: manualTarget.user_id,
  goal_type: "lose",
  current_weight_kg: 80,
  target_weight_kg: 70,
  goal_pace_kg_per_week: 0.4,
  activity_level: "moderately_active",
  effective_from: "2026-11-06T10:00:00Z",
  effective_to: null,
  created_at: "2026-11-06T10:00:00Z",
};

describe("dashboard daily targets", () => {
  it("displays the exact values from the active saved manual target", () => {
    expect(getDashboardTargetValues(manualTarget)).toEqual({
      calories: "1,900",
      protein: "135",
      carbohydrates: "240",
      fat: "60",
      source: "manual",
    });
  });

  it("keeps the active saved target consistent between profile settings and dashboard", () => {
    const profileForm = profileRecordsToFormValues({
      profile,
      currentWeightKg: 80,
      goal,
      targets: manualTarget,
    });
    const dashboard = getDashboardTargetValues(manualTarget);

    expect(profileForm).toMatchObject({
      calories: "1900",
      proteinG: "135",
      carbohydratesG: "240",
      fatG: "60",
      targetSource: "manual",
    });
    expect(dashboard).toEqual({
      calories: "1,900",
      protein: profileForm.proteinG,
      carbohydrates: profileForm.carbohydratesG,
      fat: profileForm.fatG,
      source: "manual",
    });
  });

  it("does not invent target values when there is no active record", () => {
    expect(getDashboardTargetValues(null)).toBeNull();
  });
});
