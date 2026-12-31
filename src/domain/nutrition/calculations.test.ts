import { describe, expect, it } from "vitest";

import {
  calculateNutrientsForQuantity,
  getRemainingCalories,
  roundNutrition,
  roundNutritionForDisplay,
  summarizeFoodLogs,
} from "@/domain/nutrition/calculations";
import type { FoodLog, Nutrients } from "@/domain/nutrition/types";

const baseNutrients: Nutrients = {
  calories: 150,
  proteinG: 10,
  carbohydratesG: 20,
  fatG: 5,
};

function log(overrides: Partial<FoodLog> = {}): FoodLog {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    user_id: "00000000-0000-4000-8000-000000000002",
    food_item_id: null,
    food_name_snapshot: "Oats",
    brand_snapshot: null,
    source: "usda",
    data_type_snapshot: "Foundation",
    source_food_id: "123",
    barcode: null,
    source_attribution: "USDA FoodData Central",
    meal_type: "breakfast",
    serving_description: "Per 100 g",
    serving_size: null,
    serving_unit: null,
    nutrient_basis: "per_100g",
    basis_quantity: 100,
    basis_unit: "g",
    basis_calories: 150,
    basis_protein_g: 10,
    basis_carbohydrates_g: 20,
    basis_fat_g: 5,
    quantity: 100,
    quantity_unit: "g",
    calories: 150,
    protein_g: 10,
    carbohydrates_g: 20,
    fat_g: 5,
    estimation_confidence: null,
    estimation_note: null,
    logged_at: "2026-11-06T04:00:00.000Z",
    local_date: "2026-11-06",
    timezone: "Asia/Manila",
    created_at: "2026-11-06T04:00:00.000Z",
    updated_at: "2026-11-06T04:00:00.000Z",
    ...overrides,
  };
}

describe("nutrition calculations", () => {
  it("scales per-100-g values proportionally", () => {
    expect(calculateNutrientsForQuantity(baseNutrients, 200, 100, "g", "g")).toEqual({
      calories: 300,
      proteinG: 20,
      carbohydratesG: 40,
      fatG: 10,
    });
  });

  it("scales per-serving values for decimal quantities", () => {
    expect(calculateNutrientsForQuantity(baseNutrients, 1.5, 1, "serving", "serving")).toEqual({
      calories: 225,
      proteinG: 15,
      carbohydratesG: 30,
      fatG: 7.5,
    });
  });

  it("scales fractional gram quantities to the stored three-decimal precision", () => {
    expect(
      calculateNutrientsForQuantity(
        {
          calories: 255.123,
          proteinG: 12.345,
          carbohydratesG: 28.677,
          fatG: 9.876,
        },
        37.5,
        100,
        "g",
        "g",
      ),
    ).toEqual({
      calories: 95.671,
      proteinG: 4.629,
      carbohydratesG: 10.754,
      fatG: 3.704,
    });
  });

  it("preserves unavailable nutrients instead of inventing values", () => {
    expect(
      calculateNutrientsForQuantity(
        { ...baseNutrients, proteinG: null },
        2,
        1,
        "serving",
        "serving",
      ),
    ).toMatchObject({ proteinG: null, calories: 300 });
  });

  it("uses consistent three-decimal rounding", () => {
    expect(roundNutrition(1.23456)).toBe(1.235);
    expect(
      calculateNutrientsForQuantity(
        baseNutrients,
        1,
        3,
        "g",
        "g",
      ).calories,
    ).toBe(50);
  });

  it("rounds stored nutrients correctly at display precision", () => {
    expect(roundNutritionForDisplay(1.149)).toBe(1.1);
    expect(roundNutritionForDisplay(1.15)).toBe(1.2);
    expect(roundNutritionForDisplay(1234.15)).toBe(1234.2);
    expect(roundNutritionForDisplay(-1.15)).toBe(-1.2);
    expect(roundNutritionForDisplay(1234.5, 0)).toBe(1235);
  });

  it.each([0, 0.0001, -1, 10001, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid quantities: %s",
    (quantity) => {
      expect(() =>
        calculateNutrientsForQuantity(
          baseNutrients,
          quantity,
          100,
          "g",
          "g",
        ),
      ).toThrow(RangeError);
    },
  );

  it("rejects incompatible measurement units instead of converting them", () => {
    expect(() =>
      calculateNutrientsForQuantity(baseNutrients, 100, 100, "ml", "g"),
    ).toThrow("does not match");
  });

  it("sums saved logs by meal and day while marking missing values incomplete", () => {
    const result = summarizeFoodLogs([
      log(),
      log({
        id: "00000000-0000-4000-8000-000000000003",
        meal_type: "lunch",
        calories: 75,
        protein_g: null,
        carbohydrates_g: 8,
        fat_g: 2,
      }),
    ]);

    expect(result.breakfast.values.calories).toBe(150);
    expect(result.lunch.values.calories).toBe(75);
    expect(result.daily.values).toEqual({
      calories: 225,
      proteinG: 10,
      carbohydratesG: 28,
      fatG: 7,
    });
    expect(result.daily.incomplete.proteinG).toBe(true);
  });

  it("uses the active calorie target for remaining calories", () => {
    expect(
      getRemainingCalories(750, {
        calories: 1900,
        protein_g: 135,
        carbohydrates_g: 240,
        fat_g: 60,
      }),
    ).toBe(1150);
    expect(getRemainingCalories(750, null)).toBeNull();
  });
});
