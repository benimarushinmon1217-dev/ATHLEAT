import { describe, expect, it } from "vitest";

import { summarizeNutritionForDisplay } from "./nutrition-display-totals";

describe("nutrition totals for display", () => {
  it("distinguishes entirely missing information from a recorded zero", () => {
    const { daily, breakfast } = summarizeNutritionForDisplay([{
      meal_type: "breakfast", calories: null, protein_g: 0, carbohydrates_g: null, fat_g: 8,
    }]);
    expect(daily).toEqual({
      values: { calories: null, proteinG: 0, carbohydratesG: null, fatG: 8 },
      incomplete: { calories: true, proteinG: false, carbohydratesG: true, fatG: false },
    });
    expect(breakfast).toEqual(daily);
  });

  it("retains known subtotals and their partial marker", () => {
    const { daily, lunch } = summarizeNutritionForDisplay([
      { meal_type: "breakfast", calories: null, protein_g: 7, carbohydrates_g: 5, fat_g: 0 },
      { meal_type: "lunch", calories: 200, protein_g: null, carbohydrates_g: 9, fat_g: 2 },
    ]);
    expect(daily.values.calories).toBe(200);
    expect(daily.incomplete.calories).toBe(true);
    expect(lunch.values.proteinG).toBeNull();
  });
});
