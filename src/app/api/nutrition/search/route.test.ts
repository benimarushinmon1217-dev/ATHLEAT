import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/server", () => ({ getAuthenticatedUser: vi.fn() }));
vi.mock("@/services/food-data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/food-data")>();
  return { ...actual, searchFoodProviders: vi.fn() };
});

import { getAuthenticatedUser } from "@/lib/auth/server";
import { FoodProviderError, searchFoodProviders } from "@/services/food-data";
import { GET } from "./route";

function request(query: string, signal?: AbortSignal) {
  return new Request(`http://localhost/api/nutrition/search${query}`, { signal });
}

describe("nutrition food search route", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getAuthenticatedUser).mockResolvedValue(
      { id: "nutrition-owner" } as Awaited<ReturnType<typeof getAuthenticatedUser>>,
    );
  });

  it("requires authentication before searching providers", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue(null);

    const response = await GET(request("?q=rice"));

    expect(response.status).toBe(401);
    expect(searchFoodProviders).not.toHaveBeenCalled();
  });

  it.each(["?q=r", `?q=${"x".repeat(161)}`, "?q=rice&provider=invalid", "?q=rice&provider=usda"])(
    "rejects invalid search input without calling providers (%s)",
    async (query) => {
      const response = await GET(request(query));

      expect(response.status).toBe(400);
      expect(searchFoodProviders).not.toHaveBeenCalled();
    },
  );

  it("trims the query and returns provider results privately", async () => {
    const results = { results: [], errors: {} };
    vi.mocked(searchFoodProviders).mockResolvedValue(results);
    const searchRequest = request("?q=%20rice%20");

    const response = await GET(searchRequest);

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual(results);
    expect(searchFoodProviders).toHaveBeenCalledWith(
      "rice",
      "all",
      searchRequest.signal,
    );
  });

  it("accepts a food name up to the AI estimate name limit", async () => {
    const name = "x".repeat(160);
    vi.mocked(searchFoodProviders).mockResolvedValue({ results: [], errors: {} });

    const response = await GET(request(`?q=${name}`));

    expect(response.status).toBe(200);
    expect(searchFoodProviders).toHaveBeenCalledWith(name, "all", expect.any(AbortSignal));
  });

  it("does not report a cancelled provider request as a search failure", async () => {
    const controller = new AbortController();
    const searchRequest = request("?q=rice", controller.signal);
    vi.mocked(searchFoodProviders).mockImplementation(async (_query, _provider, signal) => {
      controller.abort();
      throw signal?.reason;
    });

    const response = await GET(searchRequest);

    expect(response.status).toBe(499);
    await expect(response.text()).resolves.toBe("");
  });

  it("preserves provider rate-limit status and message", async () => {
    vi.mocked(searchFoodProviders).mockRejectedValue(
      new FoodProviderError("Open Food Facts is temporarily rate-limiting requests. Try again later.", 429),
    );

    const response = await GET(request("?q=rice"));

    expect(response.status).toBe(429);
    await expect(response.json()).resolves.toEqual({
      error: "Open Food Facts is temporarily rate-limiting requests. Try again later.",
    });
  });
});
