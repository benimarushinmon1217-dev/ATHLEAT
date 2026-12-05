"use server";

import { revalidatePath } from "next/cache";

import { calculateNutrientsForQuantity, roundNutrition } from "@/domain/nutrition/calculations";
import { estimatedMealSchema } from "@/features/nutrition/estimated-meal-schema";
import type { NutritionActionResult } from "@/features/nutrition/actions";
import {
  getLocalDateForTimeZone,
  getStartOfLocalDateUtc,
  isValidLocalDate,
} from "@/lib/dates/local-date";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  FoodEstimationError,
  verifyFoodEstimateToken,
} from "@/services/nutrition/food-estimation";

function failure(error: string): NutritionActionResult<never> {
  return { ok: false, error };
}

export async function logEstimatedMeal(
  input: unknown,
): Promise<NutritionActionResult> {
  const parsed = estimatedMealSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      parsed.error.issues[0]?.message ?? "Review the meal estimate before saving.",
    );
  }

  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");

  const supabase = await createSupabaseServerClient();
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || !profile) {
    return failure("Your profile timezone could not be loaded.");
  }

  if (!isValidLocalDate(parsed.data.localDate)) {
    return failure("Select a valid local calendar date.");
  }
  const loggedAt = new Date(
    getStartOfLocalDateUtc(parsed.data.localDate, profile.timezone).getTime() +
      12 * 60 * 60 * 1000,
  );
  if (
    getLocalDateForTimeZone(loggedAt, profile.timezone) !==
      parsed.data.localDate ||
    parsed.data.localDate >
      getLocalDateForTimeZone(new Date(), profile.timezone)
  ) {
    return failure("Meals can only be logged for today or an earlier date.");
  }

  try {
    const rows = parsed.data.items.map((item) => {
      if (item.kind === "ai") {
        const verified = verifyFoodEstimateToken(item.token);
        if (item.quantityUnit !== verified.unit) {
          throw new FoodEstimationError(
            "The reviewed quantity unit no longer matches the estimate.",
            400,
          );
        }
        const basisQuantity = verified.unit === "serving" ? 1 : 100;
        const basisScale = basisQuantity / verified.quantity;
        const basisNutrition = {
          calories: roundNutrition(verified.calories * basisScale),
          proteinG: roundNutrition(verified.proteinG * basisScale),
          carbohydratesG: roundNutrition(
            verified.carbohydratesG * basisScale,
          ),
          fatG: roundNutrition(verified.fatG * basisScale),
        };
        const totals = calculateNutrientsForQuantity(
          basisNutrition,
          item.quantity,
          basisQuantity,
          item.quantityUnit,
          verified.unit,
        );
        return {
          user_id: user.id,
          food_item_id: null,
          food_name_snapshot: item.name,
          brand_snapshot: null,
          source: "ai_estimated" as const,
          data_type_snapshot: "AI estimate (unverified)",
          source_food_id: null,
          barcode: null,
          source_attribution: "AI-estimated nutrition · unverified",
          meal_type: parsed.data.mealType,
          serving_description: `${verified.quantity} ${verified.unit} · estimated`,
          serving_size:
            verified.unit === "serving" ? null : verified.quantity,
          serving_unit:
            verified.unit === "serving" ? null : verified.unit,
          nutrient_basis:
            verified.unit === "g"
              ? ("per_100g" as const)
              : verified.unit === "ml"
                ? ("per_100ml" as const)
                : ("per_serving" as const),
          basis_quantity: basisQuantity,
          basis_unit: verified.unit,
          basis_calories: basisNutrition.calories,
          basis_protein_g: basisNutrition.proteinG,
          basis_carbohydrates_g: basisNutrition.carbohydratesG,
          basis_fat_g: basisNutrition.fatG,
          quantity: roundNutrition(item.quantity),
          quantity_unit: item.quantityUnit,
          calories: totals.calories,
          protein_g: totals.proteinG,
          carbohydrates_g: totals.carbohydratesG,
          fat_g: totals.fatG,
          logged_at: loggedAt.toISOString(),
          local_date: parsed.data.localDate,
          timezone: profile.timezone,
          estimation_confidence: verified.confidence,
          estimation_note: verified.notes || null,
        };
      }

      const basisQuantity =
        item.quantityUnit === "serving" ? 1 : 100;
      const basisScale = basisQuantity / item.quantity;
      const basisNutrition = {
        calories: roundNutrition(item.calories * basisScale),
        proteinG: roundNutrition(item.proteinG * basisScale),
        carbohydratesG: roundNutrition(item.carbohydratesG * basisScale),
        fatG: roundNutrition(item.fatG * basisScale),
      };
      return {
        user_id: user.id,
        food_item_id: null,
        food_name_snapshot: item.name,
        brand_snapshot: null,
        source: "user_estimated" as const,
        data_type_snapshot: "User-entered estimate",
        source_food_id: null,
        barcode: null,
        source_attribution: "User-entered estimate · unverified",
        meal_type: parsed.data.mealType,
        serving_description: `${item.quantity} ${item.quantityUnit} · user estimate`,
        serving_size:
          item.quantityUnit === "serving" ? null : item.quantity,
        serving_unit:
          item.quantityUnit === "serving" ? null : item.quantityUnit,
        nutrient_basis:
          item.quantityUnit === "g"
            ? ("per_100g" as const)
            : item.quantityUnit === "ml"
              ? ("per_100ml" as const)
              : ("per_serving" as const),
        basis_quantity: basisQuantity,
        basis_unit: item.quantityUnit,
        basis_calories: basisNutrition.calories,
        basis_protein_g: basisNutrition.proteinG,
        basis_carbohydrates_g: basisNutrition.carbohydratesG,
        basis_fat_g: basisNutrition.fatG,
        quantity: roundNutrition(item.quantity),
        quantity_unit: item.quantityUnit,
        calories: calculateNutrientsForQuantity(
          basisNutrition,
          item.quantity,
          basisQuantity,
          item.quantityUnit,
          item.quantityUnit,
        ).calories,
        protein_g: calculateNutrientsForQuantity(
          basisNutrition,
          item.quantity,
          basisQuantity,
          item.quantityUnit,
          item.quantityUnit,
        ).proteinG,
        carbohydrates_g: calculateNutrientsForQuantity(
          basisNutrition,
          item.quantity,
          basisQuantity,
          item.quantityUnit,
          item.quantityUnit,
        ).carbohydratesG,
        fat_g: calculateNutrientsForQuantity(
          basisNutrition,
          item.quantity,
          basisQuantity,
          item.quantityUnit,
          item.quantityUnit,
        ).fatG,
        logged_at: loggedAt.toISOString(),
        local_date: parsed.data.localDate,
        timezone: profile.timezone,
        estimation_confidence: null,
        estimation_note: null,
      };
    });

    const { error } = await supabase.from("food_logs").insert(rows);
    if (error) return failure("The estimated meal could not be logged. Try again.");
  } catch (error) {
    if (error instanceof FoodEstimationError) return failure(error.message);
    throw error;
  }

  revalidatePath("/nutrition");
  revalidatePath("/");
  revalidatePath("/progress");
  revalidatePath("/calendar");
  return { ok: true };
}
