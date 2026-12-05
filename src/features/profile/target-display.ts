import type { DailyTargetRecord } from "@/features/profile/form-types";

export function getDashboardTargetValues(targets: DailyTargetRecord | null) {
  if (!targets) return null;

  return {
    calories: targets.calories.toLocaleString("en-US"),
    protein: targets.protein_g.toString(),
    carbohydrates: targets.carbohydrates_g.toString(),
    fat: targets.fat_g.toString(),
    source: targets.source,
  };
}
