import type { ActivityLevel } from "@/domain/goals/nutrition-targets";
import type {
  DailyTargetRecord,
  GoalRecord,
  ProfileFormValues,
  ProfileRecords,
} from "@/features/profile/form-types";
import {
  centimetersToHeight,
  kilogramsToWeight,
} from "@/lib/units/conversions";

export function getEmptyProfileFormValues(
  timezone = "Asia/Manila",
): ProfileFormValues {
  return {
    displayName: "",
    ageYears: "",
    timezone,
    preferredUnits: "imperial",
    height: "",
    currentWeight: "",
    goalType: "maintain",
    targetWeight: "",
    pacePercentPerWeek: "0.5",
    activityLevel: "moderately_active",
    calories: "2000",
    proteinG: "100",
    carbohydratesG: "200",
    fatG: "67",
    targetSource: "estimated",
  };
}

function nearestPacePercent(paceKg: number, currentWeightKg: number) {
  if (currentWeightKg <= 0) return 0.5;
  const actual = (paceKg / currentWeightKg) * 100;
  const options = [0.25, 0.5, 0.7];
  return options.reduce((nearest, option) =>
    Math.abs(option - actual) < Math.abs(nearest - actual) ? option : nearest,
  );
}

export function profileRecordsToFormValues({
  profile,
  currentWeightKg,
  goal,
  targets,
}: {
  profile: ProfileRecords | null;
  currentWeightKg: number | null;
  goal: GoalRecord | null;
  targets: DailyTargetRecord | null;
}): ProfileFormValues {
  const values = getEmptyProfileFormValues(profile?.timezone);
  if (!profile) return values;

  const units = profile.preferred_units;
  const currentWeight = currentWeightKg ?? goal?.current_weight_kg ?? null;
  const targetWeight =
    goal?.goal_type === "maintain"
      ? currentWeight
      : (goal?.target_weight_kg ?? currentWeight);

  return {
    ...values,
    displayName: profile.display_name ?? "",
    ageYears: profile.age_years?.toString() ?? "",
    timezone: profile.timezone || "Asia/Manila",
    preferredUnits: units,
    height:
      profile.height_cm === null
        ? ""
        : centimetersToHeight(profile.height_cm, units).toFixed(
              2,
          ),
    currentWeight:
      currentWeight === null
        ? ""
        : kilogramsToWeight(currentWeight, units).toFixed(
            units === "metric" ? 3 : 2,
          ),
    goalType: goal?.goal_type ?? "maintain",
    targetWeight:
      targetWeight === null
        ? ""
        : kilogramsToWeight(targetWeight, units).toFixed(
            units === "metric" ? 3 : 2,
          ),
    pacePercentPerWeek: goal
      ? nearestPacePercent(goal.goal_pace_kg_per_week, goal.current_weight_kg)
          .toString()
      : values.pacePercentPerWeek,
    activityLevel: (goal?.activity_level ??
      "moderately_active") as ActivityLevel,
    calories: targets?.calories.toString() ?? values.calories,
    proteinG: targets?.protein_g.toString() ?? values.proteinG,
    carbohydratesG:
      targets?.carbohydrates_g.toString() ?? values.carbohydratesG,
    fatG: targets?.fat_g.toString() ?? values.fatG,
    targetSource: targets?.source ?? "estimated",
  };
}
