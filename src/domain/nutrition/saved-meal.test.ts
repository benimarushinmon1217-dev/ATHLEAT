import { describe, expect, it } from "vitest";

import { mealIngredientSchema, scaleMealIngredients } from "./saved-meal";

const oats = {
  food_name_snapshot: "Oats",
  brand_snapshot: null,
  source: "usda",
  data_type_snapshot: null,
  source_food_id: "123",
  barcode: null,
  source_attribution: "USDA",
  serving_description: "100 g",
  serving_size: 100,
  serving_unit: "g",
  nutrient_basis: "per_100g",
  basis_quantity: 100,
  basis_unit: "g",
  basis_calories: 380,
  basis_protein_g: null,
  basis_carbohydrates_g: 66,
  basis_fat_g: 0,
  quantity: 125,
  quantity_unit: "g",
  estimation_confidence: null,
  estimation_note: null,
};

describe("saved meal ingredients", () => {
  it("stores the base snapshot without private row identifiers or stale totals", () => {
    const item = mealIngredientSchema.parse({
      ...oats,
      user_id: "an-owner",
      food_item_id: "deleted-food",
      calories: 1,
    });
    expect(item).toEqual(oats);
  });

  it("keeps local food source attribution in reusable meal snapshots", () => {
    const item = mealIngredientSchema.parse({
      ...oats,
      source: "local",
      source_food_id: "fnri-pork-adobo-vegetables",
      food_name_snapshot: "Pork adobo with vegetables",
      source_attribution: "DOST-FNRI recipe",
      nutrient_basis: "per_serving",
      basis_unit: "serving",
      quantity_unit: "serving",
      quantity: 1,
    });
    expect(item.source).toBe("local");
  });

  it("scales each ingredient in its source unit and keeps unknown nutrients null", () => {
    const item = mealIngredientSchema.parse(oats);
    const milk = mealIngredientSchema.parse({
      ...item,
      food_name_snapshot: "Milk",
      serving_unit: "ml",
      basis_unit: "ml",
      nutrient_basis: "per_100ml",
      quantity_unit: "ml",
      quantity: 240,
    });

    const scaled = scaleMealIngredients([item, milk], 2, 0.5);

    expect(scaled).toEqual([
      { ...item, quantity: 31.25, basis_protein_g: null, basis_fat_g: 0 },
      { ...milk, quantity: 60 },
    ]);
  });

  it("rounds quantities and rejects portions outside the allowed range", () => {
    const item = mealIngredientSchema.parse(oats);
    expect(scaleMealIngredients([item], 3, 1)?.[0].quantity).toBe(41.667);
    expect(scaleMealIngredients([item], 1000, 0.001)).toBeNull();
    expect(scaleMealIngredients([item], 1, 1000)).toBeNull();
    expect(scaleMealIngredients([item], 0, 1)).toBeNull();
  });
});
