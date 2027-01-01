import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  client: vi.fn(),
  revalidate: vi.fn(),
}));

vi.mock("@/lib/auth/server", () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: mocks.client }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

import { removeFavoriteFood, saveFavoriteFood } from "./favorite-food-actions";

const userId = "00000000-0000-4000-8000-000000000001";
const foodId = "00000000-0000-4000-8000-00000000000a";
const version = "2026-12-31T12:00:00.000Z";
const favorite = { provider: "usda", id: "123", name: "Oats", quantity: 150.5555, unit: "g" };

function mockDatabase() {
  const custom = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { name: "My oats" }, error: null }),
  };
  const favorites = {
    insert: vi.fn().mockResolvedValue({ error: null }),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { provider_id: "123" }, error: null }),
  };
  mocks.client.mockResolvedValue({
    from: vi.fn((table: string) => table === "food_items" ? custom : favorites),
  });
  return { custom, favorites };
}

describe("favorite food actions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({ id: userId });
  });

  it("inserts a first favorite with owner/provider identity and preferred portion", async () => {
    const { favorites } = mockDatabase();
    expect(await saveFavoriteFood({ ...favorite, user_id: "another-user" })).toEqual({ ok: true });
    expect(favorites.insert).toHaveBeenCalledWith({
      user_id: userId, provider: "usda", provider_id: "123", food_item_id: null,
      name: "Oats", quantity: 150.556, quantity_unit: "g",
    });
    expect(mocks.revalidate).toHaveBeenCalledWith("/");
  });

  it("updates an existing favorite only at the displayed version", async () => {
    const { favorites } = mockDatabase();
    expect(await saveFavoriteFood({ ...favorite, expectedUpdatedAt: version })).toEqual({ ok: true });
    expect(favorites.update).toHaveBeenCalledWith(expect.objectContaining({ quantity: 150.556 }));
    expect(favorites.eq.mock.calls).toEqual([
      ["user_id", userId], ["provider", "usda"], ["provider_id", "123"], ["updated_at", version],
    ]);
    expect(favorites.insert).not.toHaveBeenCalled();
  });

  it("rejects a stale favorite update without refreshing", async () => {
    const { favorites } = mockDatabase();
    favorites.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    expect(await saveFavoriteFood({ ...favorite, expectedUpdatedAt: version })).toEqual({
      ok: false,
      error: "This favorite changed in another session. Refresh and try again.",
    });
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });

  it("resolves custom food only in the signed-in account and uses the stored name", async () => {
    const { custom, favorites } = mockDatabase();
    const input = { ...favorite, provider: "custom", id: foodId.toUpperCase(), unit: "serving", quantity: 2 };
    expect(await saveFavoriteFood(input)).toEqual({ ok: true });
    expect(custom.eq.mock.calls).toEqual([["id", foodId], ["user_id", userId]]);
    expect(favorites.insert).toHaveBeenCalledWith(expect.objectContaining({
      food_item_id: foodId, name: "My oats", quantity: 2,
    }));

    custom.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    expect(await saveFavoriteFood(input)).toMatchObject({ ok: false });
    expect(favorites.insert).toHaveBeenCalledOnce();
  });

  it("saves a local Philippine food reference without a private food row", async () => {
    const { favorites } = mockDatabase();
    expect(await saveFavoriteFood({
      provider: "local", id: "fnri-pork-adobo-vegetables", name: "Pork adobo with vegetables",
      quantity: 1, unit: "serving",
    })).toEqual({ ok: true });
    expect(favorites.insert).toHaveBeenCalledWith(expect.objectContaining({
      provider: "local", provider_id: "fnri-pork-adobo-vegetables", food_item_id: null,
      quantity_unit: "serving",
    }));
  });

  it("scopes unfavorite to the signed-in account, provider, and item", async () => {
    const { favorites } = mockDatabase();
    expect(await removeFavoriteFood({ ...favorite, quantity: 150.556, expectedUpdatedAt: version })).toEqual({ ok: true });
    expect(favorites.eq.mock.calls).toEqual([
      ["user_id", userId], ["provider", "usda"], ["provider_id", "123"],
      ["name", "Oats"], ["quantity", 150.556], ["quantity_unit", "g"], ["updated_at", version],
    ]);
    expect(favorites.select).toHaveBeenCalledWith("provider_id");
  });

  it("rejects an unfavorite from a stale portion and does not refresh", async () => {
    const { favorites } = mockDatabase();
    favorites.maybeSingle.mockResolvedValueOnce({ data: null, error: null });

    expect(await removeFavoriteFood({ ...favorite, quantity: 150.556, expectedUpdatedAt: version })).toEqual({
      ok: false,
      error: "This favorite changed in another session. Refresh and try again.",
    });
    expect(favorites.eq.mock.calls).toContainEqual(["updated_at", version]);
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });

  it("rejects anonymous users and invalid custom portions before touching the database", async () => {
    mocks.auth.mockResolvedValueOnce(null);
    expect(await saveFavoriteFood(favorite)).toMatchObject({ ok: false });
    expect(await saveFavoriteFood({ ...favorite, provider: "custom", id: foodId })).toMatchObject({ ok: false });
    expect(mocks.client).not.toHaveBeenCalled();
  });
});
