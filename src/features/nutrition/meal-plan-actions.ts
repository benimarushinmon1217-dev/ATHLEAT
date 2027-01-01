"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { roundNutrition } from "@/domain/nutrition/calculations";
import { mealIngredientsSchema, mealTypes, scaleMealIngredients } from "@/domain/nutrition/saved-meal";
import type { NutritionActionResult } from "@/features/nutrition/actions";
import { firstMealPlanDate, getMealPlanWeekStart } from "@/features/nutrition/meal-plan-week";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { addCalendarDays, getLocalDateForTimeZone, isValidLocalDate } from "@/lib/dates/local-date";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuid = z.uuid();
const planFields = z.object({
  date: z.string().refine(isValidLocalDate),
  meal: z.enum(mealTypes),
  servings: z.number().min(0.001).max(1000).transform(roundNutrition),
});
const planInput = planFields.extend({ id: uuid });
const updatePlanInput = planInput.extend({ previous: planFields });
const removePlanInput = z.object({ id: uuid, previous: planFields });
const copyInput = z.object({
  sourceDate: z.string().refine(isValidLocalDate),
  targetDate: z.string().refine(isValidLocalDate),
}).refine(({ sourceDate, targetDate }) => sourceDate !== targetDate);

type ServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

async function loadToday(supabase: ServerClient, userId: string) {
  const { data, error } = await supabase.from("profiles")
    .select("timezone").eq("id", userId).maybeSingle();
  return error || !data ? null : getLocalDateForTimeZone(new Date(), data.timezone);
}

function refreshPlans() {
  revalidatePath("/nutrition");
  revalidatePath("/calendar");
  revalidatePath("/");
}

export async function addMealPlan(input: unknown): Promise<NutritionActionResult> {
  const parsed = planInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Choose a recipe, date, meal, and serving count." };
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: "Sign in to plan meals." };
  const supabase = await createSupabaseServerClient();
  const { id, date, meal, servings } = parsed.data;
  const [today, recipe] = await Promise.all([
    loadToday(supabase, user.id),
    supabase.from("saved_meals").select("name, servings, ingredients")
      .eq("id", id).eq("user_id", user.id).maybeSingle(),
  ]);
  if (!today || date < today || date > addCalendarDays(today, 365)) {
    return { ok: false, error: "Choose a date from today through the next 365 days." };
  }
  if (recipe.error || !recipe.data) return { ok: false, error: "That saved recipe is unavailable." };
  const ingredients = mealIngredientsSchema.safeParse(recipe.data.ingredients);
  if (!ingredients.success || !scaleMealIngredients(ingredients.data, recipe.data.servings, servings)) {
    return { ok: false, error: "That portion cannot be planned." };
  }
  const { error } = await supabase.from("meal_plans").insert({
    user_id: user.id,
    planned_date: date,
    meal_type: meal,
    name: recipe.data.name,
    recipe_servings: recipe.data.servings,
    planned_servings: servings,
    ingredients: ingredients.data,
  });
  if (error) return { ok: false, error: "This meal could not be planned. Try again." };
  refreshPlans();
  return { ok: true };
}

export async function updateMealPlan(input: unknown): Promise<NutritionActionResult> {
  const parsed = updatePlanInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Refresh the planner and choose a valid date, meal, and serving count." };
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: "Sign in to edit meal plans." };
  const supabase = await createSupabaseServerClient();
  const { id, date, meal, servings, previous } = parsed.data;
  const stalePlan = "This plan changed or is no longer available. Refresh the planner.";
  const [today, plan] = await Promise.all([
    loadToday(supabase, user.id),
    supabase.from("meal_plans").select("ingredients, recipe_servings")
      .eq("id", id).eq("user_id", user.id).maybeSingle(),
  ]);
  if (plan.error) return { ok: false, error: "This plan is unavailable." };
  if (!plan.data) return { ok: false, error: stalePlan };
  if (!today || (date !== previous.date && date < today) || date > addCalendarDays(today, 365)) {
    return { ok: false, error: "Choose today or a future date within 365 days for rescheduling." };
  }
  const ingredients = mealIngredientsSchema.safeParse(plan.data.ingredients);
  if (!ingredients.success || !scaleMealIngredients(ingredients.data, plan.data.recipe_servings, servings)) {
    return { ok: false, error: "That portion cannot be planned." };
  }
  const { data, error } = await supabase.from("meal_plans")
    .update({ planned_date: date, meal_type: meal, planned_servings: servings })
    .eq("id", id).eq("user_id", user.id)
    .eq("planned_date", previous.date).eq("meal_type", previous.meal).eq("planned_servings", previous.servings)
    .select("id").maybeSingle();
  if (error) return { ok: false, error: "The plan could not be updated." };
  if (!data) return { ok: false, error: stalePlan };
  refreshPlans();
  return { ok: true };
}

export async function removeMealPlan(input: unknown): Promise<NutritionActionResult> {
  const parsed = removePlanInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Refresh the planner and choose a valid plan." };
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: "Sign in to remove meal plans." };
  const supabase = await createSupabaseServerClient();
  const { id, previous } = parsed.data;
  const { data, error } = await supabase.from("meal_plans").delete()
    .eq("id", id).eq("user_id", user.id)
    .eq("planned_date", previous.date).eq("meal_type", previous.meal).eq("planned_servings", previous.servings)
    .select("id").maybeSingle();
  if (error) return { ok: false, error: "The plan could not be removed." };
  if (!data) return { ok: false, error: "This plan changed or is no longer available. Refresh the planner." };
  refreshPlans();
  return { ok: true };
}

export async function copyMealPlanDay(input: unknown): Promise<NutritionActionResult<number>> {
  const parsed = copyInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Choose two different planning dates." };
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: "Sign in to copy meal plans." };
  const supabase = await createSupabaseServerClient();
  const { sourceDate, targetDate } = parsed.data;
  const { data, error } = await supabase.rpc("copy_meal_plans", {
    p_source_date: sourceDate,
    p_target_date: targetDate,
  });
  if (error?.code === "22023") {
    return { ok: false, error: "Choose a destination from today through the next 365 days." };
  }
  if (error || data === null) return { ok: false, error: "The meal plans could not be copied. Try again." };
  if (data > 0) refreshPlans();
  return { ok: true, data };
}

export async function copyMealPlanWeek(input: unknown): Promise<NutritionActionResult<number>> {
  const parsed = copyInput.safeParse(input);
  if (!parsed.success || parsed.data.sourceDate < firstMealPlanDate || parsed.data.targetDate < firstMealPlanDate) {
    return { ok: false, error: "Choose a different planning week." };
  }
  const sourceWeek = getMealPlanWeekStart(parsed.data.sourceDate);
  const targetWeek = getMealPlanWeekStart(parsed.data.targetDate);
  if (sourceWeek === targetWeek) return { ok: false, error: "Choose a different planning week." };
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: "Sign in to copy a meal plan week." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("copy_meal_plan_week", {
    p_source_week_start: sourceWeek,
    p_target_week_start: targetWeek,
  });
  if (error?.code === "22023") {
    return { ok: false, error: "Choose a full destination week from today through the next 365 days." };
  }
  if (error || data === null) return { ok: false, error: "The week could not be copied. Try again." };
  if (data > 0) refreshPlans();
  return { ok: true, data };
}

export async function convertMealPlan(input: unknown): Promise<NutritionActionResult> {
  const parsed = uuid.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Choose a planned meal." };
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: "Sign in to log a planned meal." };
  const supabase = await createSupabaseServerClient();
  const { error, data } = await supabase.rpc("log_meal_plan", { p_plan_id: parsed.data });
  if (error || !data) return { ok: false, error: "The plan could not be logged. Check its date and availability." };
  refreshPlans();
  revalidatePath("/progress");
  return { ok: true };
}
