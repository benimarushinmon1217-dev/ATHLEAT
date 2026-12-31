import { afterEach, describe, expect, it, vi } from "vitest";

import { getFoodProviderDetail } from "@/services/food-data";

describe("food provider detail identifiers", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each(["usda", "open_food_facts"] as const)(
    "rejects a nonnumeric %s identifier before contacting any provider",
    async (provider) => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);

      await expect(
        getFoodProviderDetail(provider, "https://127.0.0.1:54321/admin"),
      ).rejects.toMatchObject({ status: 400 });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );
});
