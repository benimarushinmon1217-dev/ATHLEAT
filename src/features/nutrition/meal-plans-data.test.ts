import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { summarizePlannedPortion } from "./meal-plans-data";

const ingredient = {
  food_name_snapshot: "Rice",
  brand_snapshot: null,
  source: "custom",
  data_type_snapshot: null,
  source_food_id: null,
  barcode: null,
  source_attribution: "Custom",
  serving_description: "Bowl",
  serving_size: 1,
  serving_unit: "piece",
  nutrient_basis: "per_serving",
  basis_quantity: 1,
  basis_unit: "serving",
  basis_calories: 220,
  basis_protein_g: null,
  basis_carbohydrates_g: 45,
  basis_fat_g: 0,
  quantity: 2,
  quantity_unit: "serving",
  estimation_confidence: null,
  estimation_note: null,
};

describe("planned portions", () => {
  it("scales the original snapshot and distinguishes unavailable and zero nutrients", () => {
    expect(summarizePlannedPortion([ingredient], 2, 0.5)).toEqual({
      totals: { calories: 110, proteinG: null, carbohydratesG: 22.5, fatG: 0 },
      incomplete: { calories: false, proteinG: true, carbohydratesG: false, fatG: false },
    });
  });

  it("reports partial nutrition when only some ingredients have known values", () => {
    expect(summarizePlannedPortion([ingredient, { ...ingredient, basis_protein_g: 6 }], 2, 1))
      .toMatchObject({ totals: { proteinG: 6 }, incomplete: { proteinG: true } });
  });

  it("rejects an invalid snapshot or quantity rather than approximating values", () => {
    expect(summarizePlannedPortion([{}], 1, 1)).toBeNull();
    expect(summarizePlannedPortion([ingredient], 1000, 0.001)).toBeNull();
    expect(summarizePlannedPortion([{ ...ingredient, quantity_unit: "g" }], 1, 1)).toBeNull();
  });
});

describe("meal plan conversion migration contract", () => {
  const sql = readFileSync(
    new URL("../../../supabase/migrations/20261205016000_meal_plans.sql", import.meta.url),
    "utf8",
  ).toLowerCase();

  it("claims a plan once and inserts its scaled ingredients in the same caller-scoped function", () => {
    const claim = sql.indexOf("delete from public.meal_plans");
    const insert = sql.indexOf("insert into public.food_logs");
    expect(claim).toBeGreaterThan(0);
    expect(insert).toBeGreaterThan(claim);
    expect(sql).toMatch(/create function public\.log_meal_plan\(p_plan_id uuid\)[\s\S]*?security invoker\s+set search_path = ''/);
    expect(sql).toContain("v_user_id uuid := auth.uid()");
    expect(sql).toContain("user_id = v_user_id and planned_date <= v_today");
    expect(sql).toContain("returning * into v_plan");
    expect(sql).toContain("round(food.quantity * v_plan.planned_servings / v_plan.recipe_servings, 3)");
    expect(sql).toContain("revoke all on function public.log_meal_plan(uuid) from public, anon, authenticated");
    expect(sql).toContain("grant execute on function public.log_meal_plan(uuid) to authenticated");
  });
});
