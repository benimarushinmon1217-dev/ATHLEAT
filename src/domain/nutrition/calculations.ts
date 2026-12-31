import type {
  DailyTargetValues,
  FoodLog,
  MealType,
  Nutrients,
  NutritionUnit,
} from "@/domain/nutrition/types";

export const NUTRITION_ROUNDING_DECIMALS = 3;

export function roundNutrition(value: number) {
  const factor = 10 ** NUTRITION_ROUNDING_DECIMALS;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function roundNutritionForDisplay(value: number, decimalPlaces = 1) {
  const factor = 10 ** decimalPlaces;
  const scaledValue = value * factor;
  const correction =
    Math.sign(scaledValue) * Number.EPSILON * Math.max(1, Math.abs(scaledValue));
  return Math.round(scaledValue + correction) / factor;
}

export function calculateNutrientsForQuantity(
  nutrients: Nutrients,
  quantity: number,
  basisQuantity: number,
  quantityUnit: NutritionUnit,
  basisUnit: NutritionUnit,
) {
  if (
    !Number.isFinite(quantity) ||
    quantity < 0.001 ||
    quantity > 10000 ||
    !Number.isFinite(basisQuantity) ||
    basisQuantity <= 0
  ) {
    throw new RangeError("Enter a quantity greater than zero and within range.");
  }
  if (quantityUnit !== basisUnit) {
    throw new RangeError(
      "The selected quantity unit does not match the food's nutrition basis.",
    );
  }

  const ratio = roundNutrition(quantity) / roundNutrition(basisQuantity);
  return Object.fromEntries(
    Object.entries(nutrients).map(([key, value]) => [
      key,
      value === null
        ? null
        : roundNutrition(roundNutrition(value) * ratio),
    ]),
  ) as Nutrients;
}

export type NutritionTotals = {
  values: Nutrients;
  incomplete: Record<keyof Nutrients, boolean>;
};

export type SummarizableFoodLog = Pick<
  FoodLog,
  | "meal_type"
  | "calories"
  | "protein_g"
  | "carbohydrates_g"
  | "fat_g"
>;

const nutrientKeys = [
  "calories",
  "proteinG",
  "carbohydratesG",
  "fatG",
] as const;

export function summarizeFoodLogs(logs: readonly SummarizableFoodLog[]): Record<
  MealType | "daily",
  NutritionTotals
> {
  const meals: MealType[] = ["breakfast", "lunch", "dinner", "snack"];
  const result = Object.fromEntries(
    [...meals, "daily"].map((key) => [
      key,
      {
        values: {
          calories: 0,
          proteinG: 0,
          carbohydratesG: 0,
          fatG: 0,
        },
        incomplete: {
          calories: false,
          proteinG: false,
          carbohydratesG: false,
          fatG: false,
        },
      },
    ]),
  ) as Record<MealType | "daily", NutritionTotals>;

  for (const log of logs) {
    for (const group of [result[log.meal_type], result.daily]) {
      for (const key of nutrientKeys) {
        const sourceKey = {
          calories: "calories",
          proteinG: "protein_g",
          carbohydratesG: "carbohydrates_g",
          fatG: "fat_g",
        }[key] as keyof SummarizableFoodLog;
        const value = log[sourceKey];
        if (typeof value !== "number") {
          group.incomplete[key] = true;
          continue;
        }
        group.values[key] = roundNutrition(
          (group.values[key] ?? 0) + value,
        );
      }
    }
  }

  return result;
}

export function getRemainingCalories(
  consumedCalories: number,
  targets: DailyTargetValues | null,
) {
  return targets ? roundNutrition(targets.calories - consumedCalories) : null;
}

export function formatQuantity(quantity: number, unit: NutritionUnit) {
  return `${Number.isInteger(quantity) ? quantity : quantity.toString()} ${unit}`;
}
