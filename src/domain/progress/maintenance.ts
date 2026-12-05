type RecordedDay = {
  calories: number | null;
  hasLogs: boolean;
  hasEstimatedCalories?: boolean;
} | undefined;

type MaintenanceEstimate =
  | {
      status: "profile_required" | "weight_coverage" | "food_coverage" |
        "unstable_weight" | "inconsistent_intake";
    }
  | {
      status: "available";
      caloriesPerDay: number;
      weeklyAverageRange: [number, number];
    };

export function estimateRecordedMaintenance({
  profileEstimate,
  weeklyWeightAverages,
  weeklyFoodRecords,
}: {
  profileEstimate: number | null;
  weeklyWeightAverages: Array<number | null>;
  weeklyFoodRecords: RecordedDay[][];
}): MaintenanceEstimate {
  // Use the application's supported calorie bounds as a display guard.
  if (
    profileEstimate === null || !Number.isFinite(profileEstimate) ||
    profileEstimate < 1000 || profileEstimate > 10000
  ) {
    return { status: "profile_required" };
  }

  const weights = weeklyWeightAverages.filter(
    (value): value is number => value !== null && Number.isFinite(value) && value > 0,
  );
  if (weeklyWeightAverages.length !== 4 || weights.length !== 4) {
    return { status: "weight_coverage" };
  }
  // Restrict the energy-balance approximation to a nearly flat smoothed trend.
  const lightest = Math.min(...weights);
  const heaviest = Math.max(...weights);
  if (heaviest - lightest > lightest * 0.005) return { status: "unstable_weight" };

  const weeks = weeklyFoodRecords.map((days) =>
    days.flatMap((day) =>
      day?.hasLogs && !day.hasEstimatedCalories && day.calories !== null &&
        Number.isFinite(day.calories) && day.calories > 0
        ? [day.calories]
        : [],
    ),
  );
  if (
    weeks.length !== 4 || weeklyFoodRecords.some((days) => days.length !== 7) ||
    weeks.some((days) => days.length !== 7)
  ) {
    return { status: "food_coverage" };
  }

  const average = (values: number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  const weeklyIntake = weeks.map(average);
  const averageIntake = average(weeklyIntake);
  const lowWeek = Math.min(...weeklyIntake);
  const highWeek = Math.max(...weeklyIntake);

  // Display filters flag discrepancies for review. They are not intake targets.
  const substantialDailyOutlier = weeks.some((days) =>
    days.some((calories) => calories < profileEstimate * 0.5 || calories > profileEstimate * 2),
  );
  if (
    substantialDailyOutlier ||
    averageIntake < 1000 || averageIntake > 10000 ||
    Math.abs(averageIntake - profileEstimate) > profileEstimate * 0.25 ||
    highWeek - lowWeek > averageIntake * 0.2
  ) {
    return { status: "inconsistent_intake" };
  }
  return {
    status: "available",
    caloriesPerDay: Math.round(averageIntake / 100) * 100,
    weeklyAverageRange: [Math.floor(lowWeek / 100) * 100, Math.ceil(highWeek / 100) * 100],
  };
}
