import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

import { loadSavedMeals } from "./saved-meals-data";

const ingredient = {
  food_name_snapshot: "Cooked white rice",
  brand_snapshot: null,
  source: "local",
  data_type_snapshot: null,
  source_food_id: "philfct-a020",
  barcode: null,
  source_attribution: "DOST-FNRI Philippine Food Composition Table, Food ID A020",
  serving_description: "100 g cooked",
  serving_size: 100,
  serving_unit: "g",
  nutrient_basis: "per_100g",
  basis_quantity: 100,
  basis_unit: "g",
  basis_calories: 129,
  basis_protein_g: 2.1,
  basis_carbohydrates_g: 29.7,
  basis_fat_g: 0.2,
  quantity: 150,
  quantity_unit: "g",
  estimation_confidence: null,
  estimation_note: null,
};

function savedMealsQuery(result: { data: unknown; error: unknown }) {
  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    order: vi.fn(() => builder),
    limit: vi.fn(() => builder),
    then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
  };
  return builder;
}

describe("loadSavedMeals", () => {
  it("scopes saved meals to the owner and excludes malformed ingredient snapshots", async () => {
    const query = savedMealsQuery({
      data: [
        { id: "meal-1", name: "Rice bowl", servings: 1, ingredients: [ingredient] },
        { id: "meal-bad", name: "Invalid snapshot", servings: 1, ingredients: [{ food_name_snapshot: "broken" }] },
      ],
      error: null,
    });
    const from = vi.fn(() => query);

    const result = await loadSavedMeals({ from } as unknown as SupabaseClient<Database>, "verified-owner");

    expect(from).toHaveBeenCalledExactlyOnceWith("saved_meals");
    expect(query.select).toHaveBeenCalledWith("id, name, servings, ingredients");
    expect(query.eq).toHaveBeenCalledWith("user_id", "verified-owner");
    expect(query.order).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(query.limit).toHaveBeenCalledWith(60);
    expect(result).toEqual({
      meals: [{ id: "meal-1", name: "Rice bowl", servings: 1, ingredients: [ingredient] }],
      error: null,
    });
  });

  it("returns the query error and an empty list when the read fails", async () => {
    const error = new Error("private saved meal failure");
    const query = savedMealsQuery({ data: null, error });

    await expect(loadSavedMeals(
      { from: vi.fn(() => query) } as unknown as SupabaseClient<Database>,
      "owner",
    )).resolves.toEqual({ meals: [], error });
  });
});
