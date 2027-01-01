"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getLocalDateForTimeZone, getMiddleOfLocalDateUtc } from "@/lib/dates/local-date";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  calculateNutrientsForQuantity,
  roundNutrition,
} from "@/domain/nutrition/calculations";
import {
  FoodProviderError,
  getFoodProviderDetail,
} from "@/services/food-data";
import {
  customFoodSchema,
  deleteFoodLogSchema,
  logFoodSchema,
  updateFoodLogSchema,
  type ParsedCustomFood,
} from "@/features/nutrition/schemas";
import type { FoodReference } from "@/domain/nutrition/types";

export type NutritionActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

function failure(error: string): NutritionActionResult<never> {
  return { ok: false, error };
}

function revalidateNutrition() {
  revalidatePath("/nutrition");
  revalidatePath("/");
  revalidatePath("/progress");
  revalidatePath("/calendar");
}

function customFoodValues(food: ParsedCustomFood) {
  return {
    name: food.name,
    brand: food.brand,
    serving_description: food.servingDescription,
    serving_size: food.servingSize,
    serving_unit: food.servingUnit,
    calories: food.calories,
    protein_g: food.proteinG,
    carbohydrates_g: food.carbohydratesG,
    fat_g: food.fatG,
  };
}

export async function createCustomFood(
  input: unknown,
): Promise<NutritionActionResult<{ id: string }>> {
  const parsed = customFoodSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      parsed.error.issues[0]?.message ?? "Review the custom food details.",
    );
  }

  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("food_items")
    .insert({
      user_id: user.id,
      ...customFoodValues(parsed.data),
    })
    .select("id")
    .single();

  if (error || !data) {
    return failure("Your custom food could not be saved. Try again.");
  }

  revalidateNutrition();
  return { ok: true, data: { id: data.id } };
}

export async function updateCustomFood(
  id: unknown,
  updatedAt: unknown,
  values: unknown,
): Promise<NutritionActionResult<{ id: string }>> {
  const foodId = z.uuid().safeParse(id);
  const version = z.iso.datetime({ offset: true }).safeParse(updatedAt);
  const parsed = customFoodSchema.safeParse(values);
  if (!foodId.success || !version.success || !parsed.success) {
    return failure("Review the custom food details.");
  }
  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("food_items")
    .update(customFoodValues(parsed.data))
    .eq("id", foodId.data)
    .eq("user_id", user.id)
    .eq("updated_at", version.data)
    .select("id")
    .maybeSingle();
  if (error || !data) return failure("That custom food could not be updated.");
  revalidateNutrition();
  return { ok: true, data: { id: data.id } };
}

async function getLoggableFood(
  provider: "usda" | "open_food_facts" | "local" | "custom",
  providerId: string,
  userId: string,
): Promise<
  | { food: FoodReference; foodItemId: null }
  | {
      food: Omit<FoodReference, "provider" | "providerId" | "dataType" | "barcode" | "imageUrl">;
      foodItemId: string;
      provider: "custom";
      providerId: string;
      barcode: null;
      dataType: "custom";
      imageUrl: null;
    }
  | null
> {
  if (provider !== "custom") {
    return {
      food: await getFoodProviderDetail(provider, providerId),
      foodItemId: null,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("food_items")
    .select("*")
    .eq("id", providerId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error("Custom food could not be loaded.");
  }
  if (!data) return null;

  return {
    food: {
      name: data.name,
      brand: data.brand,
      servingDescription: data.serving_description,
      servingSize: data.serving_size,
      servingUnit: data.serving_unit,
      nutrientBasis: "per_serving",
      basisQuantity: 1,
      basisUnit: "serving",
      nutrients: {
        calories: data.calories,
        proteinG: data.protein_g,
        carbohydratesG: data.carbohydrates_g,
        fatG: data.fat_g,
      },
      attribution: data.source_attribution,
    },
    foodItemId: data.id,
    provider: "custom",
    providerId: data.id,
    barcode: null,
    dataType: "custom",
    imageUrl: null,
  };
}

export async function logFood(
  input: unknown,
): Promise<NutritionActionResult> {
  const parsed = logFoodSchema.safeParse(input);
  if (!parsed.success) {
    return failure(parsed.error.issues[0]?.message ?? "Review the food entry.");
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

  const now = new Date();
  const today = getLocalDateForTimeZone(now, profile.timezone);
  const localDate = parsed.data.localDate ?? today;
  if (localDate > today) {
    return failure("Meals can only be logged for today or an earlier date.");
  }

  // Historical entries need an instant within the selected local calendar day.
  const loggedAt = localDate === today
    ? now
    : getMiddleOfLocalDateUtc(localDate, profile.timezone);
  if (getLocalDateForTimeZone(loggedAt, profile.timezone) !== localDate) {
    return failure("That calendar date does not exist in your profile timezone.");
  }

  try {
    const resolved = await getLoggableFood(
      parsed.data.provider,
      parsed.data.providerId,
      user.id,
    );
    if (!resolved) return failure("That custom food is no longer available.");

    const food =
      "provider" in resolved
        ? {
            ...resolved.food,
            provider: resolved.provider,
            providerId: resolved.providerId,
            dataType: resolved.dataType,
            barcode: resolved.barcode,
            imageUrl: resolved.imageUrl,
          }
        : resolved.food;
    const quantity = roundNutrition(parsed.data.quantity);
    if (quantity < 0.001 || quantity > 10000) {
      return failure("Enter a valid serving quantity.");
    }
    if (parsed.data.quantityUnit !== food.basisUnit) {
      return failure(
        "The quantity unit must match the food's nutrition reference unit.",
      );
    }

    const totals = calculateNutrientsForQuantity(
      food.nutrients,
      quantity,
      food.basisQuantity,
      parsed.data.quantityUnit,
      food.basisUnit,
    );

    const { error } = await supabase.from("food_logs").insert({
      user_id: user.id,
      food_item_id: resolved.foodItemId,
      food_name_snapshot: food.name,
      brand_snapshot: food.brand,
      source: parsed.data.provider,
      data_type_snapshot: food.dataType,
      source_food_id:
        parsed.data.provider === "custom" ? null : food.providerId,
      barcode: food.barcode,
      source_attribution: food.attribution,
      meal_type: parsed.data.mealType,
      serving_description: food.servingDescription,
      serving_size: food.servingSize,
      serving_unit: food.servingUnit,
      nutrient_basis: food.nutrientBasis,
      basis_quantity: food.basisQuantity,
      basis_unit: food.basisUnit,
      basis_calories: food.nutrients.calories,
      basis_protein_g: food.nutrients.proteinG,
      basis_carbohydrates_g: food.nutrients.carbohydratesG,
      basis_fat_g: food.nutrients.fatG,
      quantity,
      quantity_unit: parsed.data.quantityUnit,
      calories: totals.calories,
      protein_g: totals.proteinG,
      carbohydrates_g: totals.carbohydratesG,
      fat_g: totals.fatG,
      logged_at: loggedAt.toISOString(),
      local_date: localDate,
      timezone: profile.timezone,
    });

    if (error) return failure("This food could not be logged. Try again.");
    revalidateNutrition();
    return { ok: true };
  } catch (error) {
    if (error instanceof FoodProviderError) return failure(error.message);
    throw error;
  }
}

export async function updateFoodLog(
  input: unknown,
): Promise<NutritionActionResult> {
  const parsed = updateFoodLogSchema.safeParse(input);
  if (!parsed.success) {
    return failure(parsed.error.issues[0]?.message ?? "Review the food entry.");
  }

  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");

  const supabase = await createSupabaseServerClient();
  const { data: snapshot, error: snapshotError } = await supabase
    .from("food_logs")
    .select("basis_quantity,basis_unit,quantity_unit,basis_calories,basis_protein_g,basis_carbohydrates_g,basis_fat_g")
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .eq("updated_at", parsed.data.updatedAt)
    .maybeSingle();
  if (snapshotError || !snapshot) {
    return failure("That food log changed or could not be loaded. Refresh and try again.");
  }

  const quantity = roundNutrition(parsed.data.quantity);
  let totals;
  try {
    totals = calculateNutrientsForQuantity(
      {
        calories: snapshot.basis_calories,
        proteinG: snapshot.basis_protein_g,
        carbohydratesG: snapshot.basis_carbohydrates_g,
        fatG: snapshot.basis_fat_g,
      },
      quantity,
      snapshot.basis_quantity,
      snapshot.quantity_unit,
      snapshot.basis_unit,
    );
  } catch {
    return failure("The saved nutrition reference is unavailable. Refresh and try again.");
  }

  const { data, error } = await supabase
    .from("food_logs")
    .update({
      quantity,
      meal_type: parsed.data.mealType,
      calories: totals.calories,
      protein_g: totals.proteinG,
      carbohydrates_g: totals.carbohydratesG,
      fat_g: totals.fatG,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .eq("updated_at", parsed.data.updatedAt)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return failure("That food log could not be updated.");
  }
  revalidateNutrition();
  return { ok: true };
}

export async function deleteFoodLog(
  input: unknown,
): Promise<NutritionActionResult> {
  const parsed = deleteFoodLogSchema.safeParse(input);
  if (!parsed.success) return failure("The food log identifier is invalid.");

  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("food_logs")
    .delete()
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .eq("updated_at", parsed.data.updatedAt)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return failure("That food log could not be deleted.");
  }
  revalidateNutrition();
  return { ok: true };
}
