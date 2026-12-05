export const NUTRITION_TARGET_FORMULA = "athleat-average-mifflin-v1";

export const ACTIVITY_FACTORS = {
  sedentary: 1.2,
  lightly_active: 1.375,
  moderately_active: 1.55,
  very_active: 1.725,
  extremely_active: 1.9,
} as const;

export type ActivityLevel = keyof typeof ACTIVITY_FACTORS;
export type GoalType = "lose" | "maintain" | "gain";

export type NutritionTargetInputs = {
  ageYears: number;
  heightCm: number;
  currentWeightKg: number;
  activityLevel: ActivityLevel;
  goalType: GoalType;
  goalPaceKgPerWeek: number;
};

export type NutritionTargets = {
  calories: number;
  proteinG: number;
  carbohydratesG: number;
  fatG: number;
  estimatedMaintenanceCalories: number;
  goalAdjustmentCalories: number;
};

export function estimateNutritionTargets(
  inputs: NutritionTargetInputs,
): NutritionTargets {
  const {
    ageYears,
    heightCm,
    currentWeightKg,
    activityLevel,
    goalType,
    goalPaceKgPerWeek,
  } = inputs;

  const basalMetabolicEstimate =
    10 * currentWeightKg + 6.25 * heightCm - 5 * ageYears - 78.5;
  const estimatedMaintenanceCalories = Math.round(
    basalMetabolicEstimate * ACTIVITY_FACTORS[activityLevel],
  );
  const weeklyAdjustment =
    (goalPaceKgPerWeek * 7700) / 7;
  const goalAdjustmentCalories =
    goalType === "lose"
      ? -weeklyAdjustment
      : goalType === "gain"
        ? weeklyAdjustment
        : 0;
  const calories = Math.min(
    10000,
    Math.max(
      1000,
      Math.round(estimatedMaintenanceCalories + goalAdjustmentCalories),
    ),
  );

  const proteinG = Math.round(
    Math.min(currentWeightKg * 1.6, (calories * 0.35) / 4),
  );
  const fatG = Math.round(
    Math.min(currentWeightKg * 0.8, (calories * 0.3) / 9),
  );
  const carbohydratesG = Math.max(
    0,
    Math.round((calories - proteinG * 4 - fatG * 9) / 4),
  );

  return {
    calories,
    proteinG,
    carbohydratesG,
    fatG,
    estimatedMaintenanceCalories,
    goalAdjustmentCalories: Math.round(goalAdjustmentCalories),
  };
}

export function calculateMacroCalories(targets: {
  proteinG: number;
  carbohydratesG: number;
  fatG: number;
}) {
  return targets.proteinG * 4 + targets.carbohydratesG * 4 + targets.fatG * 9;
}
