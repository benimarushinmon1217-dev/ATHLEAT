import { describe, expect, it } from "vitest";

import { getFoodDescriptionReview, parseFoodDescription } from "./food-description";

describe("food description parsing", () => {
  it("separates weighed foods without splitting conjunctions within food names", () => {
    expect(parseFoodDescription("200g cooked rice and 150g chicken breast")).toEqual([
      { foodName: "cooked rice", quantity: 200, unit: "g", originalUnit: "g" },
      { foodName: "chicken breast", quantity: 150, unit: "g", originalUnit: "g" },
    ]);
    expect(parseFoodDescription("100g mac and cheese")[0].foodName).toBe("mac and cheese");
  });

  it("keeps ambiguous counts and missing amounts for review", () => {
    expect(parseFoodDescription("Two slices of bread with peanut butter")).toEqual([
      { foodName: "bread", quantity: 2, unit: null, originalUnit: "slices" },
      { foodName: "peanut butter", quantity: null, unit: null, originalUnit: null },
    ]);
    expect(parseFoodDescription("100g pork adobo and two boiled eggs")[1]).toMatchObject({
      foodName: "boiled eggs", quantity: 2, unit: null,
    });
  });

  it("recognizes serving and metric units without converting among incompatible units", () => {
    expect(parseFoodDescription("One serving of oatmeal and 250ml milk")).toEqual([
      { foodName: "oatmeal", quantity: 1, unit: "serving", originalUnit: "serving" },
      { foodName: "milk", quantity: 250, unit: "ml", originalUnit: "ml" },
    ]);
    expect(parseFoodDescription("1/2 l milk")[0]).toMatchObject({ quantity: 500, unit: "ml" });
    expect(parseFoodDescription("1/0 l milk")[0].quantity).toBeNull();
  });

  it("reports when the review limit would omit ingredients instead of hiding the limit", () => {
    const description = Array.from({ length: 13 }, (_, index) => `ingredient ${index + 1}`).join("; ");
    const review = getFoodDescriptionReview(description);

    expect(parseFoodDescription(description)).toHaveLength(13);
    expect(review.foods).toHaveLength(12);
    expect(review.omittedCount).toBe(1);
    expect(getFoodDescriptionReview("rice; beans").omittedCount).toBe(0);
  });
});
