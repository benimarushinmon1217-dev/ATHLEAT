import { describe, expect, it } from "vitest";

import {
  calculateEstimatedMealItem,
  convertEstimateQuantity,
  estimateBasisNutrition,
  estimateQuantityToBasis,
} from "@/domain/nutrition/estimated-meal";

const nutrients = {
  calories: 300,
  proteinG: 20,
  carbohydratesG: 40,
  fatG: 10,
};

describe("estimated meal quantities", () => {
  it("converts equivalent mass and volume units deterministically", () => {
    expect(estimateQuantityToBasis(2, "oz", "g")).toBe(56.699);
    expect(convertEstimateQuantity(100, "ml", "fl oz")).toBe(3.381);
    expect(convertEstimateQuantity(2, "lb", "oz")).toBe(32);
  });

  it("rounds converted fractional quantities to the stored three-decimal precision", () => {
    expect(convertEstimateQuantity(0.072, "oz", "lb")).toBe(0.005);
    expect(convertEstimateQuantity(-0.072, "oz", "lb")).toBe(-0.005);
  });

  it("rejects conversions across different dimensions", () => {
    expect(() => convertEstimateQuantity(1, "g", "ml")).toThrow(RangeError);
    expect(() => estimateQuantityToBasis(1, "oz", "ml")).toThrow(RangeError);
  });

  it("recalculates the reviewed macro totals when quantity changes", () => {
    const basis = estimateBasisNutrition(nutrients, 200, "g");
    expect(basis).toEqual({
      basisQuantity: 100,
      nutrients: {
        calories: 150,
        proteinG: 10,
        carbohydratesG: 20,
        fatG: 5,
      },
    });
    expect(
      calculateEstimatedMealItem(
        basis.nutrients,
        100,
        "g",
        basis.basisQuantity,
        "g",
      ),
    ).toEqual({
      calories: 150,
      proteinG: 10,
      carbohydratesG: 20,
      fatG: 5,
    });
  });
});
