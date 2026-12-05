import type { SupabaseClient } from "@supabase/supabase-js";

import { calculateNutrientsForQuantity, roundNutrition } from "@/domain/nutrition/calculations";
import { mealIngredientsSchema, scaleMealIngredients } from "@/domain/nutrition/saved-meal";
import type { Nutrients } from "@/domain/nutrition/types";
import type { Database } from "@/types/database";
import { getMealPlanWeek } from "@/features/nutrition/meal-plan-week";

type PlanRow = Database["public"]["Tables"]["meal_plans"]["Row"];
export type PlannedMeal = Pick<PlanRow, "id" | "planned_date" | "meal_type" | "name" | "planned_servings"> & {
  totals: Nutrients;
  incomplete: Record<keyof Nutrients, boolean>;
};

const nutrientKeys = ["calories", "proteinG", "carbohydratesG", "fatG"] as const;

export function summarizePlannedPortion(
  snapshot: unknown,
  recipeServings: number,
  servings: number,
): Pick<PlannedMeal, "totals" | "incomplete"> | null {
  const parsed = mealIngredientsSchema.safeParse(snapshot);
  if (!parsed.success) return null;
  const ingredients = scaleMealIngredients(parsed.data, recipeServings, servings);
  if (!ingredients) return null;

  const totals: Nutrients = { calories: null, proteinG: null, carbohydratesG: null, fatG: null };
  const incomplete = { calories: false, proteinG: false, carbohydratesG: false, fatG: false };
  try {
    for (const item of ingredients) {
      const nutrients = calculateNutrientsForQuantity({
        calories: item.basis_calories,
        proteinG: item.basis_protein_g,
        carbohydratesG: item.basis_carbohydrates_g,
        fatG: item.basis_fat_g,
      }, item.quantity, item.basis_quantity, item.quantity_unit, item.basis_unit);
      for (const key of nutrientKeys) {
        const value = nutrients[key];
        if (value === null) incomplete[key] = true;
        else totals[key] = roundNutrition((totals[key] ?? 0) + value);
      }
    }
  } catch {
    return null;
  }
  return { totals, incomplete };
}

export async function loadMealPlans(supabase: SupabaseClient<Database>, userId: string, date: string) {
  const { data, error } = await supabase.from("meal_plans")
    .select("id, planned_date, meal_type, name, planned_servings, recipe_servings, ingredients")
    .eq("user_id", userId)
    .eq("planned_date", date)
    .order("created_at")
    .order("id")
    .limit(100);

  const plans: PlannedMeal[] = [];
  for (const { ingredients, recipe_servings, ...plan } of data ?? []) {
    const summary = summarizePlannedPortion(ingredients, recipe_servings, plan.planned_servings);
    if (summary) plans.push({ ...plan, ...summary });
  }
  return { plans, error };
}

export async function loadMealPlanWeek(supabase: SupabaseClient<Database>, userId: string, date: string) {
  const days = getMealPlanWeek(date);
  const { data, error } = await supabase.from("meal_plans")
    .select("planned_date")
    .eq("user_id", userId)
    .gte("planned_date", days[0])
    .lte("planned_date", days[6])
    .order("planned_date")
    .limit(701);

  if (error || !data || data.length > 700) return null;
  const counts = new Map(days.map((day) => [day, 0]));
  for (const { planned_date } of data) {
    counts.set(planned_date, (counts.get(planned_date) ?? 0) + 1);
  }
  return days.map((day) => ({ date: day, count: counts.get(day) ?? 0 }));
}
