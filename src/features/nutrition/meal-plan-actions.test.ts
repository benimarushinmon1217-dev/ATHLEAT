import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  client: vi.fn(),
  revalidate: vi.fn(),
}));

vi.mock("@/lib/auth/server", () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: mocks.client }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

import { removeMealPlan, updateMealPlan } from "./meal-plan-actions";

const userId = "00000000-0000-4000-8000-000000000001";
const planId = "00000000-0000-4000-8000-000000000002";

function mockRemoval(data: { id: string } | null, error: { message: string } | null = null) {
  const query = {
    error,
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data, error }),
  };
  const from = vi.fn().mockReturnValue(query);
  mocks.client.mockResolvedValue({ from });
  return { from, query };
}

describe("removeMealPlan", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({ id: userId });
  });

  it("refreshes the planner and summaries after an owned plan is deleted", async () => {
    const { from, query } = mockRemoval({ id: planId });

    const previous = { date: "2026-12-30", meal: "lunch" as const, servings: 1.5 };
    expect(await removeMealPlan({ id: planId, previous })).toEqual({ ok: true });
    expect(from).toHaveBeenCalledWith("meal_plans");
    expect(query.delete).toHaveBeenCalledOnce();
    expect(query.eq.mock.calls).toEqual([
      ["id", planId], ["user_id", userId], ["planned_date", previous.date],
      ["meal_type", previous.meal], ["planned_servings", previous.servings],
    ]);
    expect(query.select).toHaveBeenCalledWith("id");
    expect(mocks.revalidate.mock.calls).toEqual([["/nutrition"], ["/calendar"], ["/"]]);
  });

  it("reports an unavailable plan when the delete matches no rows", async () => {
    mockRemoval(null);

    expect(await removeMealPlan({
      id: planId,
      previous: { date: "2026-12-30", meal: "lunch", servings: 1.5 },
    })).toEqual({
      ok: false,
      error: "This plan changed or is no longer available. Refresh the planner.",
    });
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });

  it("reports a database failure without refreshing the planner", async () => {
    mockRemoval(null, { message: "Database unavailable" });

    expect(await removeMealPlan({
      id: planId,
      previous: { date: "2026-12-30", meal: "lunch", servings: 1.5 },
    })).toEqual({ ok: false, error: "The plan could not be removed." });
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });

  it("rejects removal without the displayed plan values before database access", async () => {
    expect(await removeMealPlan(planId)).toMatchObject({ ok: false });
    expect(mocks.client).not.toHaveBeenCalled();
  });
});

describe("updateMealPlan", () => {
  const previous = { date: "2026-12-30", meal: "lunch", servings: 1.5 };
  const input = { id: planId, date: "2026-12-31", meal: "dinner", servings: 2, previous };

  function mockUpdate(result: { id: string } | null) {
    const plan = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: {
        recipe_servings: 1,
        ingredients: [{
          food_name_snapshot: "Rice", brand_snapshot: null, source: "custom", data_type_snapshot: null,
          source_food_id: null, barcode: null, source_attribution: "Custom", serving_description: "Cup",
          serving_size: null, serving_unit: null, nutrient_basis: "per_serving", basis_quantity: 1,
          basis_unit: "serving", basis_calories: 200, basis_protein_g: null, basis_carbohydrates_g: null,
          basis_fat_g: null, quantity: 1, quantity_unit: "serving", estimation_confidence: null,
          estimation_note: null,
        }],
      }, error: null }),
    };
    const update = {
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: result, error: null }),
    };
    const profile = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { timezone: "Asia/Manila" }, error: null }),
    };
    const from = vi.fn().mockReturnValueOnce(profile).mockReturnValueOnce(plan).mockReturnValueOnce(update);
    mocks.client.mockResolvedValue({ from });
    return update;
  }

  beforeEach(() => {
    vi.resetAllMocks();
    vi.setSystemTime(new Date("2026-12-30T04:00:00Z"));
    mocks.auth.mockResolvedValue({ id: userId });
  });

  afterEach(() => vi.useRealTimers());

  it("updates only the owned plan with the date, meal and servings shown in the editor", async () => {
    const query = mockUpdate({ id: planId });

    expect(await updateMealPlan(input)).toEqual({ ok: true });
    expect(query.update).toHaveBeenCalledWith({ planned_date: input.date, meal_type: input.meal, planned_servings: input.servings });
    expect(query.eq.mock.calls).toEqual([
      ["id", planId], ["user_id", userId], ["planned_date", previous.date],
      ["meal_type", previous.meal], ["planned_servings", previous.servings],
    ]);
    expect(mocks.revalidate.mock.calls).toEqual([["/nutrition"], ["/calendar"], ["/"]]);
  });

  it("asks for a refresh when the original plan values no longer match", async () => {
    mockUpdate(null);

    expect(await updateMealPlan(input)).toEqual({
      ok: false, error: "This plan changed or is no longer available. Refresh the planner.",
    });
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });

  it("requires the original plan values before accessing the database", async () => {
    const query = mockUpdate({ id: planId });

    expect(await updateMealPlan({ ...input, previous: undefined })).toMatchObject({ ok: false });
    expect(mocks.client).not.toHaveBeenCalled();
    expect(query.update).not.toHaveBeenCalled();
  });
});
