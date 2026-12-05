"use server";

import { revalidatePath } from "next/cache";

import {
  estimateNutritionTargets,
  NUTRITION_TARGET_FORMULA,
} from "@/domain/goals/nutrition-targets";
import { profileOnboardingSchema } from "@/features/profile/schemas";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { SupabaseConfigurationError } from "@/lib/env";
import { roundTo } from "@/lib/units/conversions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SaveProfileResult = {
  ok: boolean;
  error?: string;
};

export async function saveProfileAndGoals(
  input: unknown,
): Promise<SaveProfileResult> {
  const parsed = profileOnboardingSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Review the highlighted fields.",
    };
  }

  const values = parsed.data;
  const currentWeightKg = roundTo(values.currentWeightKg, 3);
  const targetWeightKg = roundTo(values.targetWeightKg, 3);
  const goalPaceKgPerWeek = roundTo(values.goalPaceKgPerWeek, 3);
  const estimate = estimateNutritionTargets({
    ageYears: values.ageYears,
    heightCm: values.heightCm,
    currentWeightKg,
    activityLevel: values.activityLevel,
    goalType: values.goalType,
    goalPaceKgPerWeek,
  });
  const calculationInputs = {
    formula: NUTRITION_TARGET_FORMULA,
    equation:
      "Average Mifflin-St Jeor BMR (10 × kg + 6.25 × cm − 5 × age − 78.5) × activity factor; goal pace adjusts calories by 7700 kcal/kg ÷ 7 days.",
    ageYears: values.ageYears,
    heightCm: roundTo(values.heightCm, 2),
    currentWeightKg,
    activityLevel: values.activityLevel,
    activityFactor: {
      sedentary: 1.2,
      lightly_active: 1.375,
      moderately_active: 1.55,
      very_active: 1.725,
      extremely_active: 1.9,
    }[values.activityLevel],
    goalType: values.goalType,
    goalPaceKgPerWeek,
    estimatedTargets: {
      calories: estimate.calories,
      proteinG: estimate.proteinG,
      carbohydratesG: estimate.carbohydratesG,
      fatG: estimate.fatG,
    },
    userAdjusted:
      values.targetSource === "manual" ||
      values.calories !== estimate.calories ||
      values.proteinG !== estimate.proteinG ||
      values.carbohydratesG !== estimate.carbohydratesG ||
      values.fatG !== estimate.fatG,
  };

  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return {
        ok: false,
        error: "Your session expired. Sign in and try again.",
      };
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("save_profile_and_goals", {
      p_display_name: values.displayName,
      p_age_years: values.ageYears,
      p_height_cm: roundTo(values.heightCm, 2),
      p_timezone: values.timezone,
      p_preferred_units: values.preferredUnits,
      p_current_weight_kg: currentWeightKg,
      p_goal_type: values.goalType,
      p_target_weight_kg: targetWeightKg,
      p_goal_pace_kg_per_week: goalPaceKgPerWeek,
      p_activity_level: values.activityLevel,
      p_target_calories: values.calories,
      p_target_protein_g: values.proteinG,
      p_target_carbohydrates_g: values.carbohydratesG,
      p_target_fat_g: values.fatG,
      p_target_source:
        calculationInputs.userAdjusted ? "manual" : "estimated",
      p_calculation_method: NUTRITION_TARGET_FORMULA,
      p_calculation_inputs: calculationInputs,
    });

    if (error) {
      return {
        ok: false,
        error:
          "Your profile couldn’t be saved. Check that the Phase 1 Supabase migration is applied and try again.",
      };
    }
  } catch (error) {
    if (error instanceof SupabaseConfigurationError) {
      return { ok: false, error: error.message };
    }
    if (
      error instanceof Error &&
      ["AuthRetryableFetchError", "FetchError"].includes(error.name)
    ) {
      return {
        ok: false,
        error: "ATHLEAT couldn’t reach Supabase. Check your connection and try again.",
      };
    }
    throw error;
  }

  revalidatePath("/");
  revalidatePath("/settings/profile");
  revalidatePath("/calendar");
  revalidatePath("/progress");
  return { ok: true };
}
