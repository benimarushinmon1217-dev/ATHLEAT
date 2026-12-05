import type { ProgressGoal, ProgressNutritionDay } from "@/domain/progress/analytics";
import { estimateRecordedMaintenance } from "@/domain/progress/maintenance";
import { addCalendarDays } from "@/lib/dates/local-date";

type DailyWeight = { date: string; valueKg: number };

export function assessGoalTrend({
  today,
  weightHistory,
  nutritionDays,
  goal,
  goalStartDate,
  profileMaintenanceCalories = null,
}: {
  today: string;
  weightHistory: DailyWeight[];
  nutritionDays: ProgressNutritionDay[];
  goal: ProgressGoal | null;
  goalStartDate: string | null;
  profileMaintenanceCalories?: number | null;
}) {
  const dailyWeights = new Map<string, number>();
  for (const { date, valueKg } of weightHistory) {
    if (Number.isFinite(valueKg) && valueKg > 0) dailyWeights.set(date, valueKg);
  }
  const nutritionByDate = new Map(nutritionDays.map((day) => [day.date, day]));
  const weeks = Array.from({ length: 4 }, (_, week) => {
    const dates = Array.from({ length: 7 }, (_, day) =>
      addCalendarDays(today, week * 7 + day - 28),
    );
    const weights = dates.flatMap((date) => {
      const weight = dailyWeights.get(date);
      return weight === undefined ? [] : [weight];
    });
    const nutrition = dates.map((date) => nutritionByDate.get(date));
    const daysWithCalories = nutrition.filter(
      (day) => day?.hasLogs && day.calories !== null,
    ).length;
    const comparisons = nutrition.flatMap((day) =>
      day?.hasLogs && day.calories !== null &&
        day.targetCalories !== null && day.targetCalories > 0
        ? [day.calories / day.targetCalories]
        : [],
    );
    const withinTargetDays = comparisons.filter(
      (ratio) => ratio >= 0.9 && ratio <= 1.1,
    ).length;
    return {
      weightDays: weights.length,
      averageKg:
        weights.length >= 3
          ? weights.reduce((sum, weight) => sum + weight, 0) / weights.length
          : null,
      daysWithCalories,
      comparableDays: comparisons.length,
      withinTargetDays,
      targets: nutrition.map((day) => day?.targetCalories ?? null),
      nutrition,
    };
  });

  const latestAverageKg = weeks[3]!.averageKg;
  const previousAverageKg = weeks[2]!.averageKg;
  const lastWeekChangeKg =
    latestAverageKg !== null && previousAverageKg !== null
      ? latestAverageKg - previousAverageKg
      : null;
  const averages = weeks.flatMap(({ averageKg }) =>
    averageKg === null ? [] : [averageKg],
  );
  const changes = averages.slice(1).map((value, index) => value - averages[index]!);
  const weeklyTrendKg =
    averages.length === 4 ? (averages[3]! - averages[0]!) / 3 : null;
  const windowStart = addCalendarDays(today, -28);
  const goalCoversWindow = goalStartDate !== null && goalStartDate <= windowStart;
  const hasNutritionCoverage = weeks.every((week) => week.daysWithCalories >= 5);
  const recordedCalorieDays = weeks.reduce((sum, week) => sum + week.daysWithCalories, 0);
  const comparableCalorieDays = weeks.reduce((sum, week) => sum + week.comparableDays, 0);
  const withinTargetDays = weeks.reduce((sum, week) => sum + week.withinTargetDays, 0);
  const targets = weeks.flatMap((week) => week.targets);
  const fixedTarget = targets[0];
  const eligibleForReview =
    fixedTarget !== null && fixedTarget !== undefined && fixedTarget > 0 &&
    targets.every((target) => target === fixedTarget) &&
    weeks.every((week) => week.comparableDays >= 5) &&
    withinTargetDays >= comparableCalorieDays * 0.8;
  const base = {
    maintenance: estimateRecordedMaintenance({
      profileEstimate: profileMaintenanceCalories,
      weeklyWeightAverages: weeks.map((week) => week.averageKg),
      weeklyFoodRecords: weeks.map((week) => week.nutrition),
    }),
    latestAverageKg,
    lastWeekChangeKg,
    weeklyTrendKg,
    weightDaysByWeek: weeks.map((week) => week.weightDays),
    recordedCalorieDays,
    hasNutritionCoverage,
    comparableCalorieDays,
    withinTargetDays,
    promptTargetReview: false,
    trajectory: null as "toward" | "away" | "at_target" | null,
    possiblePlateau: false,
    projectedWeeks: null as number | null,
  };
  if (
    !goal || goal.goal_type === "maintain" || !goalCoversWindow ||
    latestAverageKg === null || weeklyTrendKg === null
  ) return base;

  const direction = goal.goal_type === "lose" ? -1 : 1;
  const remainingKg = (goal.target_weight_kg - latestAverageKg) * direction;
  if (remainingKg <= 0) return { ...base, trajectory: "at_target" as const };

  // These thresholds gate display confidence and do not prescribe a rate.
  const flatBandKg = latestAverageKg * 0.005;
  const possiblePlateau =
    Math.max(...averages) - Math.min(...averages) <= flatBandKg;
  if (possiblePlateau) {
    return { ...base, possiblePlateau, promptTargetReview: eligibleForReview };
  }

  const consistentDirection = changes.every((change) => change * direction > 0);
  const consistentlyAway = changes.every((change) => change * direction < 0);
  const weeksAtObservedRate = remainingKg / Math.abs(weeklyTrendKg);
  const projectionAllowed =
    consistentDirection &&
    changes.every((change) => Math.abs(change) <= Math.min(0.75, latestAverageKg * 0.01)) &&
    weeksAtObservedRate >= 1 &&
    weeksAtObservedRate <= 12;
  return {
    ...base,
    trajectory: consistentDirection ? "toward" : consistentlyAway ? "away" : null,
    projectedWeeks: projectionAllowed ? Math.ceil(weeksAtObservedRate) : null,
    promptTargetReview: consistentlyAway && eligibleForReview,
  } as const;
}
