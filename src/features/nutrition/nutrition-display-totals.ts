import {
  summarizeFoodLogs,
  type SummarizableFoodLog,
} from "@/domain/nutrition/calculations";
import type { Nutrients } from "@/domain/nutrition/types";

const sourceFields = {
  calories: "calories",
  proteinG: "protein_g",
  carbohydratesG: "carbohydrates_g",
  fatG: "fat_g",
} as const;

type NutrientKey = keyof Nutrients;
const nutrientKeys = Object.keys(sourceFields) as NutrientKey[];

export function summarizeNutritionForDisplay(logs: readonly SummarizableFoodLog[]) {
  const totals = summarizeFoodLogs(logs);
  const known = new Set<string>();
  for (const log of logs) {
    for (const key of nutrientKeys) {
      if (typeof log[sourceFields[key]] === "number") {
        known.add(`daily:${key}`);
        known.add(`${log.meal_type}:${key}`);
      }
    }
  }

  for (const [group, { values, incomplete }] of Object.entries(totals)) {
    for (const key of nutrientKeys) {
      if (incomplete[key] && !known.has(`${group}:${key}`)) values[key] = null;
    }
  }
  return totals;
}
