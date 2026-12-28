import { describe, expect, it } from "vitest";

import type { FoodReference } from "@/domain/nutrition/types";
import { rankFoodResults, summarizeFoodDiscovery, type DiscoveryRow } from "./food-discovery";

const logged: DiscoveryRow = {
  source: "usda", food_item_id: null, source_food_id: "42",
  food_name_snapshot: "Oats", quantity: 150, quantity_unit: "g",
};

function candidate(id: string, name: string, protein: number | null): FoodReference {
  return {
    provider: "usda", providerId: id, name, brand: null, dataType: null,
    barcode: null, imageUrl: null, servingDescription: "100 g", servingSize: 100,
    servingUnit: "g", nutrientBasis: "per_100g", basisQuantity: 100, basisUnit: "g",
    nutrients: { calories: 300, proteinG: protein, carbohydratesG: null, fatG: null },
    attribution: "USDA",
  };
}

describe("food discovery", () => {
  it("counts stable provider identities and keeps the most recent quantity", () => {
    const foods = summarizeFoodDiscovery([
      logged,
      { ...logged, source: "open_food_facts", quantity: 80 },
      { ...logged, source: "local", source_food_id: "philfct-a020", food_name_snapshot: "Cooked white rice" },
      { ...logged, quantity: 100 },
      { ...logged, source: "ai_estimated" },
      { ...logged, source: "custom", food_item_id: null },
    ]);
    expect(foods.recent).toHaveLength(3);
    expect(foods.recent.some(({ provider, id }) => provider === "local" && id === "philfct-a020")).toBe(true);
    expect(foods.frequent).toEqual([
      { provider: "usda", id: "42", name: "Oats", quantity: 150, unit: "g", frequency: 2 },
    ]);
  });

  it("ranks exact matches, history, and known zero as a complete nutrient", () => {
    const known = summarizeFoodDiscovery([logged, logged]);
    const results = rankFoodResults([
      candidate("3", "Oats", null),
      candidate("4", "Oats snack", 10),
      candidate("42", "Oats", null),
      candidate("7", "Oats", 0),
    ], "  OATS ", known.recent);
    expect(results.map(({ providerId }) => providerId)).toEqual(["42", "7", "3", "4"]);
  });

  it("prioritizes favorites within the same relevance group", () => {
    const results = rankFoodResults([
      candidate("3", "Oats", null),
      candidate("4", "Oats snack", 10),
      candidate("42", "Oats", 12),
    ], "oats", [], [{ provider: "usda", id: "3" }, { provider: "usda", id: "4" }]);
    expect(results.map(({ providerId }) => providerId)).toEqual(["3", "42", "4"]);
  });

  it("puts a matching local cooked reference above packaged matches", () => {
    const local = { ...candidate("philfct-a020", "Cooked white rice", 2.1), provider: "local" as const };
    const packaged = {
      ...candidate("12345678", "White rice", 3),
      provider: "open_food_facts" as const,
      brand: "Packaged brand",
    };
    expect(rankFoodResults([packaged, local], "white rice", []).map(({ provider }) => provider))
      .toEqual(["local", "open_food_facts"]);
  });
});
