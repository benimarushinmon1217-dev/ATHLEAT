import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  client: vi.fn(),
  revalidate: vi.fn(),
}));

vi.mock("@/lib/auth/server", () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: mocks.client }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

import { logReusableMeal, saveMealFromHistory } from "./saved-meal-actions";

const userId = "00000000-0000-4000-8000-000000000001";
const mealId = "00000000-0000-4000-8000-000000000002";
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

function mockDatabase() {
  const profiles = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { timezone: "Asia/Manila" }, error: null }),
  };
  const savedMeals = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    insert: vi.fn().mockResolvedValue({ error: null }),
    maybeSingle: vi.fn().mockResolvedValue({
      data: { servings: 2, ingredients: [ingredient] },
      error: null,
    }),
  };
  const foodLogs = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({
      data: [{ ...ingredient, food_item_id: "private-custom-id", calories: 440 }],
      error: null,
    }),
    insert: vi.fn().mockResolvedValue({ error: null }),
  };
  mocks.client.mockResolvedValue({
    from: vi.fn((table: string) => ({
      profiles,
      saved_meals: savedMeals,
      food_logs: foodLogs,
    })[table]),
  });
  return { savedMeals, foodLogs };
}

describe("reusable meal actions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-11T04:00:00.000Z"));
    mocks.auth.mockResolvedValue({ id: userId });
  });
  afterEach(() => vi.useRealTimers());

  it("saves only a scoped meal's ingredient snapshots", async () => {
    const { savedMeals, foodLogs } = mockDatabase();
    expect(await saveMealFromHistory({
      name: " Rice bowl ", servings: 2, sourceDate: "2026-10-10", sourceMeal: "lunch",
    })).toEqual({ ok: true });
    expect(foodLogs.eq.mock.calls).toEqual([
      ["user_id", userId], ["local_date", "2026-10-10"], ["meal_type", "lunch"],
    ]);
    expect(savedMeals.insert).toHaveBeenCalledWith({
      user_id: userId, name: "Rice bowl", servings: 2, ingredients: [ingredient],
    });
  });

  it("rejects saving a meal from a future local date before reading logs", async () => {
    const { savedMeals, foodLogs } = mockDatabase();
    expect(await saveMealFromHistory({
      name: "Future meal", servings: 2, sourceDate: "2026-10-12", sourceMeal: "lunch",
    })).toEqual({ ok: false, error: "Choose a past or current date to save a meal." });
    expect(foodLogs.select).not.toHaveBeenCalled();
    expect(savedMeals.insert).not.toHaveBeenCalled();
  });

  it("logs an owned recipe portion as one batch, without copying old totals or references", async () => {
    const { savedMeals, foodLogs } = mockDatabase();
    expect(await logReusableMeal({
      source: "saved", id: mealId, servings: 0.5, targetDate: "2026-10-11", targetMeal: "dinner",
    })).toEqual({ ok: true });
    expect(savedMeals.eq.mock.calls).toEqual([["id", mealId], ["user_id", userId]]);
    expect(foodLogs.insert).toHaveBeenCalledOnce();
    expect(foodLogs.insert).toHaveBeenCalledWith([{
      ...ingredient,
      quantity: 0.5,
      user_id: userId,
      meal_type: "dinner",
      local_date: "2026-10-11",
      timezone: "Asia/Manila",
      logged_at: "2026-10-11T04:00:00.000Z",
    }]);
    expect(mocks.revalidate).toHaveBeenCalledWith("/");
  });

  it("copies an owner-scoped historical meal into today's local meal as one batch", async () => {
    const { foodLogs } = mockDatabase();
    expect(await logReusableMeal({
      source: "history", sourceDate: "2026-10-10", sourceMeal: "lunch",
      targetDate: "2026-10-11", targetMeal: "dinner",
    })).toEqual({ ok: true });
    expect(foodLogs.eq.mock.calls).toEqual([
      ["user_id", userId], ["local_date", "2026-10-10"], ["meal_type", "lunch"],
    ]);
    expect(foodLogs.insert).toHaveBeenCalledExactlyOnceWith([{
      ...ingredient,
      user_id: userId,
      meal_type: "dinner",
      local_date: "2026-10-11",
      timezone: "Asia/Manila",
      logged_at: "2026-10-11T04:00:00.000Z",
    }]);
  });

  it("does not log a recipe that is missing from the scoped read", async () => {
    const { savedMeals, foodLogs } = mockDatabase();
    savedMeals.maybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await logReusableMeal({
      source: "saved", id: mealId, servings: 1, targetDate: "2026-10-11", targetMeal: "dinner",
    })).toMatchObject({ ok: false });
    expect(foodLogs.insert).not.toHaveBeenCalled();
  });

  it("rejects copying history from a future local date before reading logs", async () => {
    const { savedMeals, foodLogs } = mockDatabase();
    expect(await logReusableMeal({
      source: "history", sourceDate: "2026-10-12", sourceMeal: "lunch",
      targetDate: "2026-10-11", targetMeal: "dinner",
    })).toEqual({ ok: false, error: "Choose a past or current source meal." });
    expect(foodLogs.select).not.toHaveBeenCalled();
    expect(foodLogs.insert).not.toHaveBeenCalled();
    expect(savedMeals.select).not.toHaveBeenCalled();
  });
});
