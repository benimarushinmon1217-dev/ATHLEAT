import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

import { loadMealPlanWeek, loadMealPlans, summarizePlannedPortion } from "./meal-plans-data";

const rice = {
  food_name_snapshot: "Cooked white rice",
  brand_snapshot: null,
  source: "local",
  data_type_snapshot: null,
  source_food_id: "philfct-a020",
  barcode: null,
  source_attribution: "PhilFCT Food ID A020",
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
  quantity: 200,
  quantity_unit: "g",
  estimation_confidence: null,
  estimation_note: null,
};

function query(result: { data: unknown; error: unknown }) {
  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    gte: vi.fn(() => builder),
    lte: vi.fn(() => builder),
    order: vi.fn(() => builder),
    limit: vi.fn(() => builder),
    then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
  };
  return builder;
}

describe("meal plan reads", () => {
  it("loads only the owner's selected local date and summarizes valid recipe portions", async () => {
    const plannedDate = "2026-12-02";
    const data = [
      { id: "valid", planned_date: plannedDate, meal_type: "lunch", name: "Rice", planned_servings: 1, recipe_servings: 2, ingredients: [rice] },
      { id: "invalid", planned_date: plannedDate, meal_type: "dinner", name: "Broken", planned_servings: 1, recipe_servings: 1, ingredients: [{ food_name_snapshot: "broken" }] },
    ];
    const read = query({ data, error: null });

    const result = await loadMealPlans(
      { from: vi.fn(() => read) } as unknown as SupabaseClient<Database>,
      "verified-owner",
      plannedDate,
    );

    expect(read.eq.mock.calls).toEqual([["user_id", "verified-owner"], ["planned_date", plannedDate]]);
    expect(read.limit).toHaveBeenCalledWith(100);
    expect(result).toEqual({ plans: [{
      id: "valid",
      planned_date: plannedDate,
      meal_type: "lunch",
      name: "Rice",
      planned_servings: 1,
      totals: { calories: 129, proteinG: 2.1, carbohydratesG: 29.7, fatG: 0.2 },
      incomplete: { calories: false, proteinG: false, carbohydratesG: false, fatG: false },
    }], error: null });
  });

  it("counts the selected Monday-to-Sunday local week with owner and date bounds", async () => {
    const read = query({
      data: [
        { planned_date: "2026-11-30" },
        { planned_date: "2026-12-02" },
        { planned_date: "2026-12-02" },
        { planned_date: "2026-12-06" },
      ],
      error: null,
    });
    const result = await loadMealPlanWeek(
      { from: vi.fn(() => read) } as unknown as SupabaseClient<Database>,
      "verified-owner",
      "2026-12-02",
    );

    expect(read.eq).toHaveBeenCalledWith("user_id", "verified-owner");
    expect(read.gte).toHaveBeenCalledWith("planned_date", "2026-11-30");
    expect(read.lte).toHaveBeenCalledWith("planned_date", "2026-12-06");
    expect(read.limit).toHaveBeenCalledWith(701);
    expect(result).toEqual([
      { date: "2026-11-30", count: 1 },
      { date: "2026-12-01", count: 0 },
      { date: "2026-12-02", count: 2 },
      { date: "2026-12-03", count: 0 },
      { date: "2026-12-04", count: 0 },
      { date: "2026-12-05", count: 0 },
      { date: "2026-12-06", count: 1 },
    ]);
  });

  it("returns unavailable for failed or over-limit weekly reads", async () => {
    const failed = query({ data: null, error: new Error("private plan read failure") });
    await expect(loadMealPlanWeek(
      { from: vi.fn(() => failed) } as unknown as SupabaseClient<Database>,
      "owner", "2026-12-02",
    )).resolves.toBeNull();

    const oversized = query({ data: Array.from({ length: 701 }, () => ({ planned_date: "2026-12-02" })), error: null });
    await expect(loadMealPlanWeek(
      { from: vi.fn(() => oversized) } as unknown as SupabaseClient<Database>,
      "owner", "2026-12-02",
    )).resolves.toBeNull();
  });
});

describe("planned portions", () => {
  const legacyIngredient = {
    ...rice,
    food_name_snapshot: "Rice",
    source: "custom",
    source_food_id: null,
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
  };

  it("scales the original snapshot and distinguishes unavailable and zero nutrients", () => {
    expect(summarizePlannedPortion([legacyIngredient], 2, 0.5)).toEqual({
      totals: { calories: 110, proteinG: null, carbohydratesG: 22.5, fatG: 0 },
      incomplete: { calories: false, proteinG: true, carbohydratesG: false, fatG: false },
    });
  });

  it("reports partial nutrition when only some ingredients have known values", () => {
    expect(summarizePlannedPortion([legacyIngredient, { ...legacyIngredient, basis_protein_g: 6 }], 2, 1))
      .toMatchObject({ totals: { proteinG: 6 }, incomplete: { proteinG: true } });
  });

  it("rejects an invalid snapshot or quantity rather than approximating values", () => {
    expect(summarizePlannedPortion([{}], 1, 1)).toBeNull();
    expect(summarizePlannedPortion([legacyIngredient], 1000, 0.001)).toBeNull();
    expect(summarizePlannedPortion([{ ...legacyIngredient, quantity_unit: "g" }], 1, 1)).toBeNull();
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
