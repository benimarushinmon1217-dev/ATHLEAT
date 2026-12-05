import { describe, expect, it } from "vitest";
import { allocateMacroGrams, getMacroPercentages } from "./macro-allocation";
import { calculateMacroCalories } from "./nutrition-targets";

describe("macro allocation", () => {
  it("converts percentages into editable whole gram targets", () => {
    const grams = allocateMacroGrams(2100, { protein: 30, carbohydrates: 45, fat: 25 });
    expect(grams).toEqual({ proteinG: 158, carbohydratesG: 236, fatG: 58 });
    expect(Math.abs(calculateMacroCalories(grams!) - 2100)).toBeLessThanOrEqual(8);
  });

  it("rejects an incomplete split or gram quantities outside existing target bounds", () => {
    expect(allocateMacroGrams(2000, { protein: 30, carbohydrates: 40, fat: 40 })).toBeNull();
    expect(allocateMacroGrams(3000, { protein: 100, carbohydrates: 0, fat: 0 })).toBeNull();
    expect(allocateMacroGrams(999, { protein: 30, carbohydrates: 40, fat: 30 })).toBeNull();
  });

  it("preserves zero shares and resolves rounding remainders without changing the total", () => {
    expect(getMacroPercentages({ proteinG: 9, carbohydratesG: 9, fatG: 4 })).toEqual({
      protein: 34, carbohydrates: 33, fat: 33,
    });
    expect(getMacroPercentages({ proteinG: 20, carbohydratesG: 20, fatG: 0 })).toEqual({
      protein: 50, carbohydrates: 50, fat: 0,
    });
    expect(getMacroPercentages({ proteinG: 0, carbohydratesG: 0, fatG: 0 })).toBeNull();
  });
});
