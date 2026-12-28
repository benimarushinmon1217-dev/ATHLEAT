import { z } from "zod";

import { roundNutrition } from "@/domain/nutrition/calculations";
import type { FoodLog } from "@/domain/nutrition/types";

export const mealTypes = ["breakfast", "lunch", "dinner", "snack"] as const;
export const MAX_MEAL_INGREDIENTS = 100;

const quantity = z.number().min(0.001).max(10000);
const unit = z.enum(["g", "ml", "serving"]);
const nutrient = z.number().nonnegative().nullable();

export const mealIngredientSchema = z.object({
  food_name_snapshot: z.string().min(1).max(160),
  brand_snapshot: z.string().nullable(),
  source: z.enum(["usda", "open_food_facts", "local", "custom", "ai_estimated", "user_estimated"]),
  data_type_snapshot: z.string().nullable(),
  source_food_id: z.string().nullable(),
  barcode: z.string().nullable(),
  source_attribution: z.string(),
  serving_description: z.string(),
  serving_size: z.number().positive().nullable(),
  serving_unit: z.enum(["g", "ml", "piece"]).nullable(),
  nutrient_basis: z.enum(["per_100g", "per_100ml", "per_serving"]),
  basis_quantity: z.number().positive(),
  basis_unit: unit,
  basis_calories: nutrient,
  basis_protein_g: nutrient,
  basis_carbohydrates_g: nutrient,
  basis_fat_g: nutrient,
  quantity,
  quantity_unit: unit,
  estimation_confidence: z.enum(["low", "medium", "high"]).nullable(),
  estimation_note: z.string().nullable(),
});

export const mealIngredientsSchema = z.array(mealIngredientSchema)
  .min(1)
  .max(MAX_MEAL_INGREDIENTS);

type MealIngredient = z.infer<typeof mealIngredientSchema>;

export type SavedMeal = {
  id: string;
  name: string;
  servings: number;
  ingredients: MealIngredient[];
};

export function snapshotMeal(logs: readonly FoodLog[]) {
  return mealIngredientsSchema.safeParse(logs);
}

export function scaleMealIngredients(
  ingredients: readonly MealIngredient[],
  recipeServings: number,
  desiredServings: number,
) {
  if (
    !Number.isFinite(recipeServings) || recipeServings <= 0 ||
    !Number.isFinite(desiredServings) || desiredServings <= 0
  ) return null;

  const ratio = desiredServings / recipeServings;
  const scaled = ingredients.map((ingredient) => ({
    ...ingredient,
    quantity: roundNutrition(ingredient.quantity * ratio),
  }));

  const result = mealIngredientsSchema.safeParse(scaled);
  return result.success ? result.data : null;
}
