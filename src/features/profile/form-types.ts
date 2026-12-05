import type { ProfileOnboardingInput } from "@/features/profile/schemas";

export type ProfileFormValues = ProfileOnboardingInput;

export type ProfileRecords = {
  id: string;
  display_name: string | null;
  age_years: number | null;
  height_cm: number | null;
  timezone: string;
  preferred_units: "metric" | "imperial";
  onboarding_completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type GoalRecord = {
  id: string;
  user_id: string;
  goal_type: "lose" | "maintain" | "gain";
  current_weight_kg: number;
  target_weight_kg: number;
  goal_pace_kg_per_week: number;
  activity_level:
    | "sedentary"
    | "lightly_active"
    | "moderately_active"
    | "very_active"
    | "extremely_active";
  effective_from: string;
  effective_to: string | null;
  created_at: string;
};

export type DailyTargetRecord = {
  id: string;
  user_id: string;
  calories: number;
  protein_g: number;
  carbohydrates_g: number;
  fat_g: number;
  source: "estimated" | "manual";
  calculation_method: string;
  calculation_inputs: unknown;
  effective_from: string;
  effective_to: string | null;
  created_at: string;
};

export type ProfileWizardData = {
  profile: ProfileRecords | null;
  currentWeightKg: number | null;
  activeGoal: GoalRecord | null;
  activeTargets: DailyTargetRecord | null;
};
