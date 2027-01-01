import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAuthenticatedUser: vi.fn(),
  createSupabaseServerClient: vi.fn(),
  revalidatePath: vi.fn(),
  getFoodProviderDetail: vi.fn(),
  insertedLog: vi.fn(),
  updatedLog: vi.fn(),
  deletedLog: vi.fn(),
  deleteLogResult: vi.fn(),
  insertedFood: vi.fn(),
  filterCall: vi.fn(),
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

vi.mock("@/services/food-data", () => ({
  FoodProviderError: class FoodProviderError extends Error {},
  getFoodProviderDetail: mocks.getFoodProviderDetail,
}));

import {
  createCustomFood,
  deleteFoodLog,
  logFood,
  updateFoodLog,
  updateCustomFood,
} from "@/features/nutrition/actions";

const userId = "00000000-0000-4000-8000-000000000001";
const logId = "00000000-0000-4000-8000-000000000002";

function createSupabaseMock() {
  let deletingLog = false;
  const profileQuery = {
    select: vi.fn(() => profileQuery),
    eq: vi.fn(() => profileQuery),
    maybeSingle: vi.fn(async () => ({
      data: { timezone: "Asia/Manila" },
      error: null,
    })),
  };
  const foodQuery = {
    update: vi.fn(() => foodQuery),
    insert: vi.fn((row) => {
      mocks.insertedFood(row);
      return {
        select: vi.fn(() => ({
          single: vi.fn(async () => ({
            data: { id: "00000000-0000-4000-8000-000000000003" },
            error: null,
          })),
        })),
      };
    }),
    select: vi.fn(() => foodQuery),
    eq: vi.fn((column: string, value: string) => {
      mocks.filterCall(column, value);
      return foodQuery;
    }),
    maybeSingle: vi.fn(async () => ({
      data: {
        id: "00000000-0000-4000-8000-000000000003",
        user_id: userId,
        name: "Homemade oats",
        brand: null,
        serving_description: "1 bowl",
        serving_size: 250,
        serving_unit: "g",
        calories: 300,
        protein_g: 10,
        carbohydrates_g: 50,
        fat_g: 6,
        source_attribution: "User-created",
      },
      error: null,
    })),
  };
  const logsQuery = {
    insert: vi.fn((row) => {
      mocks.insertedLog(row);
      return Promise.resolve({ error: null });
    }),
    update: vi.fn((row) => {
      mocks.updatedLog(row);
      return logsQuery;
    }),
    delete: vi.fn(() => {
      deletingLog = true;
      return logsQuery;
    }),
    eq: vi.fn((column: string, value: string) => {
      mocks.filterCall(column, value);
      return logsQuery;
    }),
    select: vi.fn(() => logsQuery),
    maybeSingle: vi.fn(async () => deletingLog ? mocks.deleteLogResult() : ({
      data: {
        id: logId,
        basis_quantity: 100,
        basis_unit: "g",
        quantity_unit: "g",
        basis_calories: 150,
        basis_protein_g: 10,
        basis_carbohydrates_g: 20,
        basis_fat_g: 5,
      },
      error: null,
    })),
  };

  const supabase = {
    from: vi.fn((table: string) => {
      if (table === "profiles") return profileQuery;
      if (table === "food_items") return foodQuery;
      return logsQuery;
    }),
  };
  return { supabase, profileQuery, foodQuery, logsQuery };
}

describe("nutrition actions", () => {
  afterEach(() => vi.useRealTimers());

  it("updates custom food through its owner scope without editing existing logs", async () => {
    const { supabase, foodQuery, logsQuery } = createSupabaseMock();
    mocks.createSupabaseServerClient.mockResolvedValue(supabase);
    const updatedAt = "2026-12-05T06:00:00.012345+00:00";
    const result = await updateCustomFood(logId, updatedAt, {
      name: "Oat mix",
      servingDescription: "1 bowl",
      servingSize: "250",
      servingUnit: "g",
      calories: "300",
    });
    expect(result.ok).toBe(true);
    expect(foodQuery.eq.mock.calls).toEqual([
      ["id", logId],
      ["user_id", userId],
      ["updated_at", updatedAt],
    ]);
    expect(foodQuery.update).toHaveBeenCalledWith(expect.objectContaining({
      name: "Oat mix",
      calories: 300,
      protein_g: null,
    }));
    expect(logsQuery.update).not.toHaveBeenCalled();
  });

  it("rejects a custom-food update without its displayed version before authentication or database access", async () => {
    mocks.getAuthenticatedUser.mockClear();
    mocks.createSupabaseServerClient.mockClear();

    const result = await updateCustomFood(logId, undefined, {
      name: "Oat mix",
      servingDescription: "1 bowl",
      servingSize: "250",
      servingUnit: "g",
      calories: "300",
    });

    expect(result).toMatchObject({ ok: false });
    expect(mocks.getAuthenticatedUser).not.toHaveBeenCalled();
    expect(mocks.createSupabaseServerClient).not.toHaveBeenCalled();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.deleteLogResult.mockReturnValue({ data: { id: logId }, error: null });
    mocks.getAuthenticatedUser.mockResolvedValue({ id: userId });
    mocks.getFoodProviderDetail.mockResolvedValue({
      provider: "usda",
      providerId: "12345",
      name: "Rolled oats",
      brand: null,
      dataType: "Foundation",
      barcode: null,
      imageUrl: null,
      servingDescription: "Per 100 g",
      servingSize: null,
      servingUnit: null,
      nutrientBasis: "per_100g",
      basisQuantity: 100,
      basisUnit: "g",
      nutrients: {
        calories: 150,
        proteinG: 10,
        carbohydratesG: 20,
        fatG: 5,
      },
      attribution: "USDA FoodData Central",
    });
    const { supabase } = createSupabaseMock();
    mocks.createSupabaseServerClient.mockResolvedValue(supabase);
  });

  it("creates private custom foods with the authenticated user's id", async () => {
    const result = await createCustomFood({
      name: "Homemade oats",
      brand: "",
      servingDescription: "1 bowl",
      servingSize: "250",
      servingUnit: "g",
      calories: "300",
      proteinG: "10",
      carbohydratesG: "50",
      fatG: "6",
    });

    expect(result.ok).toBe(true);
    expect(mocks.insertedFood).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: userId,
        name: "Homemade oats",
        calories: 300,
      }),
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/nutrition");
  });

  it("logs provider facts fetched on the server and derives the local date", async () => {
    const result = await logFood({
      provider: "usda",
      providerId: "12345",
      quantity: "200",
      quantityUnit: "g",
      mealType: "lunch",
    });

    expect(result).toEqual({ ok: true });
    const inserted = mocks.insertedLog.mock.calls[0]?.[0];
    expect(inserted).toMatchObject({
      user_id: userId,
      source: "usda",
      data_type_snapshot: "Foundation",
      source_food_id: "12345",
      food_name_snapshot: "Rolled oats",
      quantity: 200,
      quantity_unit: "g",
      calories: 300,
      protein_g: 20,
      carbohydrates_g: 40,
      fat_g: 10,
      meal_type: "lunch",
      basis_quantity: 100,
      basis_calories: 150,
      local_date: expect.any(String),
      timezone: "Asia/Manila",
    });
    expect(mocks.getFoodProviderDetail).toHaveBeenCalledWith("usda", "12345");
  });

  it("logs a local Philippine food reference with its source snapshot", async () => {
    mocks.getFoodProviderDetail.mockResolvedValueOnce({
      provider: "local",
      providerId: "philfct-a020",
      name: "Cooked white rice",
      brand: null,
      dataType: "PhilFCT",
      barcode: null,
      imageUrl: null,
      servingDescription: "100 g cooked",
      servingSize: 100,
      servingUnit: "g",
      nutrientBasis: "per_100g",
      basisQuantity: 100,
      basisUnit: "g",
      nutrients: { calories: 129, proteinG: 2.1, carbohydratesG: 29.7, fatG: 0.2 },
      attribution: "DOST-FNRI PhilFCT: Rice, well-milled, boiled (Food ID A020).",
    });

    const result = await logFood({
      provider: "local",
      providerId: "philfct-a020",
      quantity: "150",
      quantityUnit: "g",
      mealType: "dinner",
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.getFoodProviderDetail).toHaveBeenCalledWith("local", "philfct-a020");
    expect(mocks.insertedLog).toHaveBeenCalledWith(expect.objectContaining({
      source: "local",
      source_food_id: "philfct-a020",
      food_name_snapshot: "Cooked white rice",
      source_attribution: expect.stringContaining("DOST-FNRI PhilFCT"),
      quantity: 150,
      calories: 193.5,
    }));
  });

  it("logs a private custom food on the selected past date", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-06T17:00:00Z"));
    const result = await logFood({
      provider: "custom",
      providerId: "00000000-0000-4000-8000-000000000003",
      quantity: "1",
      quantityUnit: "serving",
      mealType: "lunch",
      localDate: "2026-11-06",
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.filterCall).toHaveBeenCalledWith("user_id", userId);
    expect(mocks.insertedLog).toHaveBeenCalledWith(expect.objectContaining({
      local_date: "2026-11-06",
      logged_at: "2026-11-06T04:00:00.000Z",
      timezone: "Asia/Manila",
      source: "custom",
    }));
  });

  it("keeps the actual instant for today in the user's timezone", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-06T17:00:00Z"));
    const result = await logFood({
      provider: "usda",
      providerId: "12345",
      quantity: "100",
      quantityUnit: "g",
      mealType: "snack",
      localDate: "2026-11-07",
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.insertedLog).toHaveBeenCalledWith(expect.objectContaining({
      local_date: "2026-11-07",
      logged_at: "2026-11-06T17:00:00.000Z",
    }));
  });

  it.each(["2026-11-08", "2026-02-30"])("rejects unavailable date %s before provider lookup or insertion", async (localDate) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-06T17:00:00Z"));
    const result = await logFood({
      provider: "usda",
      providerId: "12345",
      quantity: "100",
      quantityUnit: "g",
      mealType: "snack",
      localDate,
    });

    expect(result.ok).toBe(false);
    expect(mocks.getFoodProviderDetail).not.toHaveBeenCalled();
    expect(mocks.insertedLog).not.toHaveBeenCalled();
  });

  it("recalculates saved nutrient totals from the immutable basis when quantity changes", async () => {
    const updatedAt = "2026-12-05T06:00:00.012345+00:00";
    const result = await updateFoodLog({
      id: logId,
      updatedAt,
      quantity: "250",
      mealType: "dinner",
    });
    expect(result).toEqual({ ok: true });
    expect(mocks.updatedLog).toHaveBeenCalledWith({
      quantity: 250,
      meal_type: "dinner",
      calories: 375,
      protein_g: 25,
      carbohydrates_g: 50,
      fat_g: 12.5,
    });
    expect(mocks.filterCall.mock.calls).toEqual([
      ["id", logId],
      ["user_id", userId],
      ["updated_at", updatedAt],
      ["id", logId],
      ["user_id", userId],
      ["updated_at", updatedAt],
    ]);
  });

  it("rejects a food-log update without its displayed version before authentication or database access", async () => {
    mocks.getAuthenticatedUser.mockClear();
    mocks.createSupabaseServerClient.mockClear();

    const result = await updateFoodLog({
      id: logId,
      quantity: "250",
      mealType: "dinner",
    });

    expect(result).toMatchObject({ ok: false });
    expect(mocks.getAuthenticatedUser).not.toHaveBeenCalled();
    expect(mocks.createSupabaseServerClient).not.toHaveBeenCalled();
  });

  it("deletes only the food-log version shown by the user", async () => {
    const updatedAt = "2026-12-05T06:00:00.012345+00:00";
    expect(await deleteFoodLog({ id: logId, updatedAt })).toEqual({ ok: true });
    expect(mocks.filterCall.mock.calls.slice(-3)).toEqual([
      ["id", logId],
      ["user_id", userId],
      ["updated_at", updatedAt],
    ]);
  });

  it("reports a stale food-log delete without refreshing nutrition views", async () => {
    mocks.deleteLogResult.mockReturnValue({ data: null, error: null });
    const result = await deleteFoodLog({
      id: logId,
      updatedAt: "2026-12-05T05:00:00+00:00",
    });
    expect(result).toMatchObject({ ok: false });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("rejects deletion without a displayed version before authentication or database access", async () => {
    mocks.getAuthenticatedUser.mockClear();
    mocks.createSupabaseServerClient.mockClear();
    const result = await deleteFoodLog({ id: logId });
    expect(result).toMatchObject({ ok: false });
    expect(mocks.getAuthenticatedUser).not.toHaveBeenCalled();
    expect(mocks.createSupabaseServerClient).not.toHaveBeenCalled();
  });

  it("rejects a quantity unit that does not match the provider reference basis", async () => {
    const result = await logFood({
      provider: "usda",
      providerId: "12345",
      quantity: "200",
      quantityUnit: "ml",
      mealType: "lunch",
    });

    expect(result).toMatchObject({
      ok: false,
      error: expect.stringContaining("must match"),
    });
    expect(mocks.insertedLog).not.toHaveBeenCalled();
  });

  it("loads private custom-food facts only for the authenticated owner", async () => {
    const result = await logFood({
      provider: "custom",
      providerId: "00000000-0000-4000-8000-000000000003",
      quantity: "2",
      quantityUnit: "serving",
      mealType: "snack",
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.filterCall).toHaveBeenCalledWith("user_id", userId);
    expect(mocks.insertedLog).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: userId,
        food_item_id: "00000000-0000-4000-8000-000000000003",
        source: "custom",
        quantity: 2,
        quantity_unit: "serving",
        calories: 600,
        source_food_id: null,
      }),
    );
  });

  it("scopes updates and deletes to the authenticated user", async () => {
    await updateFoodLog({
      id: logId,
      updatedAt: "2026-12-05T06:00:00.012345+00:00",
      quantity: "1",
      mealType: "snack",
    });
    await deleteFoodLog({
      id: logId,
      updatedAt: "2026-12-05T06:00:00.012345+00:00",
    });

    expect(mocks.filterCall).toHaveBeenCalledWith("user_id", userId);
  });

  it("deletes only an owned food log", async () => {
    const result = await deleteFoodLog({
      id: logId,
      updatedAt: "2026-12-05T06:00:00.012345+00:00",
    });
    expect(result).toEqual({ ok: true });
  });

  it("does not save when there is no authenticated user", async () => {
    mocks.getAuthenticatedUser.mockResolvedValue(null);
    const result = await createCustomFood({
      name: "Food",
      servingDescription: "1",
      servingSize: "1",
      servingUnit: "piece",
      calories: "10",
      proteinG: "",
      carbohydratesG: "",
      fatG: "",
    });
    expect(result.ok).toBe(false);
    expect(mocks.insertedFood).not.toHaveBeenCalled();
  });
});
