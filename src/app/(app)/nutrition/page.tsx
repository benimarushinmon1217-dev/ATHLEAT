import { redirect } from "next/navigation";
import { connection } from "next/server";

import { AuthenticatedPageBoundary } from "@/components/layout/authenticated-page-boundary";
import { NutritionTracker } from "@/features/nutrition/components/nutrition-tracker";
import { loadSavedMeals } from "@/features/nutrition/saved-meals-data";
import { loadFavoriteFoods } from "@/features/nutrition/favorite-foods-data";
import { loadMealPlans, loadMealPlanWeek } from "@/features/nutrition/meal-plans-data";
import { firstMealPlanDate } from "@/features/nutrition/meal-plan-week";
import { summarizeNutritionForDisplay } from "@/features/nutrition/nutrition-display-totals";
import {
  loadCustomFoods,
  loadFoodDiscovery,
  loadFoodLogsForDate,
} from "@/features/nutrition/data";
import { loadDailyTargetsForDate } from "@/features/profile/data";
import { ProfileLoadError } from "@/features/profile/components/profile-load-error";
import {
  addCalendarDays,
  getLocalDateForTimeZone,
  isValidLocalDate,
} from "@/lib/dates/local-date";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getNutritionLoadErrorPresentation,
  logNutritionLoadFailure,
} from "@/features/nutrition/load-error";

type NutritionPageProps = {
  searchParams: Promise<{ date?: string | string[]; planDate?: string | string[] }>;
};

export default function NutritionPage(props: NutritionPageProps) {
  return (
    <AuthenticatedPageBoundary>
      <NutritionContent {...props} />
    </AuthenticatedPageBoundary>
  );
}

async function NutritionContent({ searchParams }: NutritionPageProps) {
  await connection();
  let user;
  try {
    user = await getAuthenticatedUser();
  } catch (error) {
    logNutritionLoadFailure("authentication/session", error);
    const presentation = getNutritionLoadErrorPresentation(
      "authentication/session",
      error,
    );
    return <ProfileLoadError {...presentation} />;
  }
  if (!user) redirect("/login?next=%2Fnutrition");

  const supabase = await createSupabaseServerClient();
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("timezone, onboarding_completed_at")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) {
    logNutritionLoadFailure("profiles", profileError);
    return (
      <ProfileLoadError
        {...getNutritionLoadErrorPresentation("profiles", profileError)}
      />
    );
  }
  if (!profile?.onboarding_completed_at) redirect("/onboarding");

  const today = getLocalDateForTimeZone(new Date(), profile.timezone);
  const params = await searchParams;
  const requestedDate = Array.isArray(params.date) ? params.date[0] : params.date;
  const localDate =
    requestedDate && isValidLocalDate(requestedDate) && requestedDate >= firstMealPlanDate && requestedDate <= today
      ? requestedDate
      : today;
  const plannedDay = typeof params.planDate === "string" &&
    isValidLocalDate(params.planDate) && params.planDate >= firstMealPlanDate &&
    params.planDate <= addCalendarDays(today, 365)
    ? params.planDate : today;
  const targetResult = await loadDailyTargetsForDate(
    supabase,
    user.id,
    localDate,
    profile.timezone,
  );
  if (targetResult.error) {
    logNutritionLoadFailure("daily_targets", targetResult.error);
    return (
      <ProfileLoadError
        {...getNutritionLoadErrorPresentation(
          "daily_targets",
          targetResult.error,
        )}
      />
    );
  }
  const activeTargets = targetResult.data;
  const [logsResult, foodsResult, savedMealsResult, discovery, favorites, plans, planWeek, matchingLogs] = await Promise.all([
    loadFoodLogsForDate(supabase, user.id, localDate),
    loadCustomFoods(supabase, user.id),
    loadSavedMeals(supabase, user.id),
    loadFoodDiscovery(supabase, user.id, addCalendarDays(today, -29)),
    loadFavoriteFoods(supabase, user.id),
    loadMealPlans(supabase, user.id, plannedDay),
    loadMealPlanWeek(supabase, user.id, plannedDay),
    plannedDay !== localDate && plannedDay <= today
      ? loadFoodLogsForDate(supabase, user.id, plannedDay)
      : null,
  ]);
  if (logsResult.error) {
    logNutritionLoadFailure("food_logs", logsResult.error);
    return (
      <ProfileLoadError
        {...getNutritionLoadErrorPresentation("food_logs", logsResult.error)}
      />
    );
  }
  if (foodsResult.error) {
    logNutritionLoadFailure("food_items", foodsResult.error);
    return (
      <ProfileLoadError
        {...getNutritionLoadErrorPresentation("food_items", foodsResult.error)}
      />
    );
  }
  const consumedLogs = plannedDay > today ? null : matchingLogs ?? logsResult;
  const plannedDayConsumed = consumedLogs && !consumedLogs.error && consumedLogs.logs.length
    ? summarizeNutritionForDisplay(consumedLogs.logs).daily
    : null;

  return (
    <NutritionTracker
      localDate={localDate}
      today={today}
      timezone={profile.timezone}
      targets={
        activeTargets
          ? {
              calories: activeTargets.calories,
              protein_g: activeTargets.protein_g,
              carbohydrates_g: activeTargets.carbohydrates_g,
              fat_g: activeTargets.fat_g,
            }
          : null
      }
      initialLogs={logsResult.logs}
      customFoods={foodsResult.foods}
      savedMeals={savedMealsResult.meals}
      savedMealsAvailable={!savedMealsResult.error}
      recentFoods={discovery.recent}
      frequentFoods={discovery.frequent}
      discoveryAvailable={!discovery.error}
      favoriteFoods={favorites.foods}
      favoritesAvailable={!favorites.error}
      plannedMeals={plans.plans}
      planDate={plannedDay}
      mealPlansAvailable={!plans.error}
      planWeek={planWeek}
      plannedDayConsumed={plannedDayConsumed}
      plannedDayConsumptionUnavailable={Boolean(consumedLogs?.error)}
    />
  );
}
