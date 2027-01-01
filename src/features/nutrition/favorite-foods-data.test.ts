import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

import { loadFavoriteFoods } from "./favorite-foods-data";

function favoritesQuery(result: { data: unknown; error: unknown }) {
  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    order: vi.fn(() => builder),
    limit: vi.fn(() => builder),
    then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
  };
  return builder;
}

describe("loadFavoriteFoods", () => {
  it("scopes favorite portions to the owner and maps provider identities and units", async () => {
    const rows = [
      { provider: "local", provider_id: "philfct-a020", name: "Cooked white rice", quantity: 150, quantity_unit: "g", updated_at: "2026-12-31T12:00:00Z" },
      { provider: "custom", provider_id: "custom-food-id", name: "Homemade soup", quantity: 2, quantity_unit: "serving", updated_at: "2026-12-30T12:00:00Z" },
    ];
    const query = favoritesQuery({ data: rows, error: null });
    const from = vi.fn(() => query);

    const result = await loadFavoriteFoods({ from } as unknown as SupabaseClient<Database>, "verified-owner");

    expect(from).toHaveBeenCalledExactlyOnceWith("food_favorites");
    expect(query.select).toHaveBeenCalledWith("provider, provider_id, name, quantity, quantity_unit, updated_at");
    expect(query.eq).toHaveBeenCalledWith("user_id", "verified-owner");
    expect(query.order.mock.calls).toEqual([
      ["created_at", { ascending: false }],
      ["provider"],
      ["provider_id"],
    ]);
    expect(query.limit).toHaveBeenCalledWith(200);
    expect(result).toEqual({
      foods: [
        { provider: "local", id: "philfct-a020", name: "Cooked white rice", quantity: 150, unit: "g", updatedAt: "2026-12-31T12:00:00Z" },
        { provider: "custom", id: "custom-food-id", name: "Homemade soup", quantity: 2, unit: "serving", updatedAt: "2026-12-30T12:00:00Z" },
      ],
      error: null,
    });
  });

  it("honors an explicit result limit and returns read failures with an empty list", async () => {
    const error = new Error("private favorite read failure");
    const query = favoritesQuery({ data: null, error });

    await expect(loadFavoriteFoods(
      { from: vi.fn(() => query) } as unknown as SupabaseClient<Database>,
      "owner",
      25,
    )).resolves.toEqual({ foods: [], error });
    expect(query.limit).toHaveBeenCalledWith(25);
  });
});
