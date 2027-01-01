import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAuthenticatedUser: vi.fn(),
  createSupabaseServerClient: vi.fn(),
  revalidatePath: vi.fn(),
  verifyFoodEstimateToken: vi.fn(),
  insertedRows: vi.fn(),
}));

vi.mock("@/lib/auth/server", () => ({
  getAuthenticatedUser: mocks.getAuthenticatedUser,
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: mocks.createSupabaseServerClient,
}));
vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));
vi.mock("@/services/nutrition/food-estimation", () => ({
  FoodEstimationError: class FoodEstimationError extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  },
  verifyFoodEstimateToken: mocks.verifyFoodEstimateToken,
}));

import { logEstimatedMeal } from "@/features/nutrition/estimated-actions";
import { FoodEstimationError } from "@/services/nutrition/food-estimation";

const userId = "00000000-0000-4000-8000-000000000001";

function setup() {
  const profileQuery = {
    select: vi.fn(() => profileQuery),
    eq: vi.fn(() => profileQuery),
    maybeSingle: vi.fn(async () => ({
      data: { timezone: "Asia/Manila" },
      error: null,
    })),
  };
  const logsQuery = {
    insert: vi.fn((rows) => {
      mocks.insertedRows(rows);
      return Promise.resolve({ error: null });
    }),
  };
  mocks.createSupabaseServerClient.mockResolvedValue({
    from: vi.fn((table: string) =>
      table === "profiles" ? profileQuery : logsQuery,
    ),
  });
}

describe("estimated meal action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthenticatedUser.mockResolvedValue({ id: userId });
    mocks.verifyFoodEstimateToken.mockReturnValue({
      version: 1,
      name: "Rice",
      quantity: 200,
      unit: "g",
      calories: 300,
      proteinG: 6,
      carbohydratesG: 66,
      fatG: 1,
      confidence: "medium",
      notes: "Portion estimated.",
    });
    setup();
  });

  it("rejects impossible calendar dates before authentication and profile reads", async () => {
    const result = await logEstimatedMeal({
      localDate: "2026-02-30",
      mealType: "lunch",
      items: [{
        kind: "manual",
        name: "Soup",
        quantity: 1,
        quantityUnit: "serving",
        calories: 100,
        proteinG: 1,
        carbohydratesG: 2,
        fatG: 3,
      }],
    });

    expect(result).toEqual({ ok: false, error: "Select a valid local calendar date." });
    expect(mocks.getAuthenticatedUser).not.toHaveBeenCalled();
    expect(mocks.createSupabaseServerClient).not.toHaveBeenCalled();
  });

  it("verifies server-signed facts and preserves the reviewed date and meal", async () => {
    const result = await logEstimatedMeal({
      localDate: "2026-11-05",
      mealType: "lunch",
      items: [
        {
          kind: "ai",
          token: "signed-estimate-token",
          name: "Edited rice name",
          quantity: 100,
          quantityUnit: "g",
          calories: 1,
          proteinG: 1,
          carbohydratesG: 1,
          fatG: 1,
        },
      ],
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.verifyFoodEstimateToken).toHaveBeenCalledWith(
      "signed-estimate-token",
    );
    expect(mocks.insertedRows).toHaveBeenCalledWith([
      expect.objectContaining({
        user_id: userId,
        source: "ai_estimated",
        food_name_snapshot: "Edited rice name",
        meal_type: "lunch",
        quantity: 100,
        quantity_unit: "g",
        basis_quantity: 100,
        basis_calories: 150,
        calories: 150,
        protein_g: 3,
        carbohydrates_g: 33,
        local_date: "2026-11-05",
        timezone: "Asia/Manila",
        logged_at: "2026-11-05T04:00:00.000Z",
        estimation_confidence: "medium",
        estimation_note: "Portion estimated.",
      }),
    ]);
  });

  it("rejects a client unit inconsistent with the signed estimate", async () => {
    const result = await logEstimatedMeal({
      localDate: "2026-11-05",
      mealType: "dinner",
      items: [
        {
          kind: "ai",
          token: "signed-estimate-token",
          name: "Rice",
          quantity: 1,
          quantityUnit: "serving",
        },
      ],
    });

    expect(result).toMatchObject({ ok: false });
    expect(mocks.insertedRows).not.toHaveBeenCalled();
  });

  it("does not insert meal rows when an AI estimate token fails verification", async () => {
    mocks.verifyFoodEstimateToken.mockImplementationOnce(() => {
      throw new FoodEstimationError("A meal estimate could not be verified.", 400);
    });

    const result = await logEstimatedMeal({
      localDate: "2026-11-05",
      mealType: "lunch",
      items: [
        {
          kind: "ai",
          token: "invalid-estimate-token",
          name: "Rice",
          quantity: 100,
          quantityUnit: "g",
        },
      ],
    });

    expect(result).toEqual({
      ok: false,
      error: "A meal estimate could not be verified.",
    });
    expect(mocks.insertedRows).not.toHaveBeenCalled();
  });

  it("stores user-entered macros as a separate unverified source", async () => {
    const result = await logEstimatedMeal({
      localDate: "2026-11-05",
      mealType: "snack",
      items: [
        {
          kind: "manual",
          name: "Homemade soup",
          quantity: 2,
          quantityUnit: "serving",
          calories: 220,
          proteinG: 12,
          carbohydratesG: 24,
          fatG: 8,
        },
      ],
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.insertedRows).toHaveBeenCalledWith([
      expect.objectContaining({
        user_id: userId,
        source: "user_estimated",
        data_type_snapshot: "User-entered estimate",
        source_food_id: null,
        meal_type: "snack",
        basis_quantity: 1,
        basis_calories: 110,
        quantity: 2,
        calories: 220,
        local_date: "2026-11-05",
      }),
    ]);
  });

  it("does not save without an authenticated user", async () => {
    mocks.getAuthenticatedUser.mockResolvedValue(null);
    const result = await logEstimatedMeal({
      localDate: "2026-11-05",
      mealType: "breakfast",
      items: [
        {
          kind: "manual",
          name: "Rice",
          quantity: 100,
          quantityUnit: "g",
          calories: 130,
          proteinG: 2,
          carbohydratesG: 28,
          fatG: 0,
        },
      ],
    });
    expect(result.ok).toBe(false);
    expect(mocks.insertedRows).not.toHaveBeenCalled();
  });
});
