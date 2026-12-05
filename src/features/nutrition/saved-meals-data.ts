import type { SupabaseClient } from "@supabase/supabase-js";

import { mealIngredientsSchema, type SavedMeal } from "@/domain/nutrition/saved-meal";
import type { Database } from "@/types/database";

export async function loadSavedMeals(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase
    .from("saved_meals")
    .select("id, name, servings, ingredients")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(60);

  const meals: SavedMeal[] = [];
  for (const meal of data ?? []) {
    const ingredients = mealIngredientsSchema.safeParse(meal.ingredients);
    if (ingredients.success) meals.push({ ...meal, ingredients: ingredients.data });
  }
  return { meals, error };
}
