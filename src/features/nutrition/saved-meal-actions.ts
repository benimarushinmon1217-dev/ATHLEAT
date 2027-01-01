"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  MAX_MEAL_INGREDIENTS,
  mealIngredientsSchema,
  mealTypes,
  scaleMealIngredients,
  snapshotMeal,
} from "@/domain/nutrition/saved-meal";
import type { NutritionActionResult } from "@/features/nutrition/actions";
import { getAuthenticatedUser } from "@/lib/auth/server";
import {
  getLocalDateForTimeZone,
  getMiddleOfLocalDateUtc,
  isValidLocalDate,
} from "@/lib/dates/local-date";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const mealType = z.enum(mealTypes);
const date = z.string().refine(isValidLocalDate);
const servings = z.number().min(0.001).max(1000);
const name = z.string().trim().min(1).max(100);

const saveInput = z.object({
  name,
  servings: z.number().int().min(1).max(1000),
  sourceDate: date,
  sourceMeal: mealType,
});

const logInput = z.discriminatedUnion("source", [
  z.object({
    source: z.literal("saved"),
    id: z.uuid(),
    servings,
    targetDate: date,
    targetMeal: mealType,
  }),
  z.object({
    source: z.literal("history"),
    sourceDate: date,
    sourceMeal: mealType,
    targetDate: date,
    targetMeal: mealType,
  }),
]);

type Client = Awaited<ReturnType<typeof createSupabaseServerClient>>;

async function loadProfileTimezone(supabase: Client, userId: string) {
  const { data, error } = await supabase.from("profiles")
    .select("timezone").eq("id", userId).maybeSingle();
  return error || !data ? null : data.timezone;
}

async function getMealSnapshot(
  supabase: Client,
  userId: string,
  sourceDate: string,
  sourceMeal: z.infer<typeof mealType>,
) {
  const { data, error } = await supabase
    .from("food_logs")
    .select("*")
    .eq("user_id", userId)
    .eq("local_date", sourceDate)
    .eq("meal_type", sourceMeal)
    .order("logged_at", { ascending: true })
    .order("id")
    .limit(MAX_MEAL_INGREDIENTS + 1);
  if (error) return null;
  const snapshot = snapshotMeal(data ?? []);
  return snapshot.success ? snapshot.data : null;
}

export async function saveMealFromHistory(input: unknown): Promise<NutritionActionResult> {
  const parsed = saveInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Enter a meal name and recipe yield." };
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: "Sign in to save meals." };

  const supabase = await createSupabaseServerClient();
  const { sourceDate, sourceMeal, name, servings } = parsed.data;
  const timezone = await loadProfileTimezone(supabase, user.id);
  if (!timezone) return { ok: false, error: "Your profile timezone could not be loaded." };
  const today = getLocalDateForTimeZone(new Date(), timezone);
  if (sourceDate > today) {
    return { ok: false, error: "Choose a past or current date to save a meal." };
  }
  const ingredients = await getMealSnapshot(supabase, user.id, sourceDate, sourceMeal);
  if (!ingredients) {
    return { ok: false, error: "Choose a meal with 1 to 100 logged foods." };
  }
  const { error } = await supabase.from("saved_meals").insert({
    user_id: user.id,
    name,
    servings,
    ingredients,
  });
  if (error) return { ok: false, error: "The meal could not be saved. Try again." };
  revalidatePath("/nutrition");
  return { ok: true };
}

export async function logReusableMeal(input: unknown): Promise<NutritionActionResult> {
  const parsed = logInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Choose a valid meal, date, and serving count." };
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: "Sign in to log meals." };

  const supabase = await createSupabaseServerClient();
  const { targetDate, targetMeal } = parsed.data;
  const timezone = await loadProfileTimezone(supabase, user.id);
  if (!timezone) return { ok: false, error: "Your profile timezone could not be loaded." };
  const now = new Date();
  const today = getLocalDateForTimeZone(now, timezone);
  if (targetDate > today) return { ok: false, error: "Choose today or an earlier date." };
  if (parsed.data.source === "history" && parsed.data.sourceDate > today) {
    return { ok: false, error: "Choose a past or current source meal." };
  }
  const loggedAt = targetDate === today
    ? now
    : getMiddleOfLocalDateUtc(targetDate, timezone);
  if (getLocalDateForTimeZone(loggedAt, timezone) !== targetDate) {
    return { ok: false, error: "The selected date does not exist in your timezone." };
  }

  let ingredients;
  if (parsed.data.source === "history") {
    ingredients = await getMealSnapshot(supabase, user.id, parsed.data.sourceDate, parsed.data.sourceMeal);
  } else {
    const { data: meal, error } = await supabase
      .from("saved_meals")
      .select("servings, ingredients")
      .eq("id", parsed.data.id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (error || !meal) return { ok: false, error: "That saved meal could not be loaded." };
    const snapshot = mealIngredientsSchema.safeParse(meal.ingredients);
    ingredients = snapshot.success
      ? scaleMealIngredients(snapshot.data, meal.servings, parsed.data.servings)
      : null;
  }
  if (!ingredients) {
    return { ok: false, error: "No usable ingredients were found at those quantities." };
  }

  // One insert keeps the meal atomic. The existing trigger computes totals
  // from each nutrient basis and keeps unknown nutrient values null.
  const { error } = await supabase.from("food_logs").insert(
    ingredients.map((ingredient) => ({
      ...ingredient,
      user_id: user.id,
      local_date: targetDate,
      meal_type: targetMeal,
      logged_at: loggedAt.toISOString(),
      timezone,
    })),
  );
  if (error) return { ok: false, error: "The meal could not be logged. Try again." };
  revalidatePath("/nutrition");
  revalidatePath("/");
  revalidatePath("/progress");
  revalidatePath("/calendar");
  return { ok: true };
}

export async function removeSavedMeal(input: unknown): Promise<NutritionActionResult> {
  const parsed = z.uuid().safeParse(input);
  if (!parsed.success) return { ok: false, error: "Choose a saved meal." };
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: "Sign in to manage saved meals." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("saved_meals")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();
  if (error || !data) return { ok: false, error: "That saved meal could not be removed." };
  revalidatePath("/nutrition");
  return { ok: true };
}
