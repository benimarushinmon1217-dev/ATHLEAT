import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/server", () => ({ getAuthenticatedUser: vi.fn() }));
vi.mock("@/services/food-data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/food-data")>();
  return { ...actual, getFoodProviderDetail: vi.fn() };
});

import { getAuthenticatedUser } from "@/lib/auth/server";
import { FoodProviderError, getFoodProviderDetail } from "@/services/food-data";
import { GET } from "./route";

function request(signal?: AbortSignal) {
  return new Request("http://localhost/api/nutrition/foods/open_food_facts/12345678", { signal });
}

const context = {
  params: Promise.resolve({ provider: "open_food_facts", providerId: "12345678" }),
};
const legacyUsdaContext = {
  params: Promise.resolve({ provider: "usda", providerId: "88" }),
};

describe("nutrition food detail route", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getAuthenticatedUser).mockResolvedValue(
      { id: "nutrition-owner" } as Awaited<ReturnType<typeof getAuthenticatedUser>>,
    );
  });

  it("does not authenticate or look up food after cancellation", async () => {
    const controller = new AbortController();
    controller.abort();

    const response = await GET(request(controller.signal), context);

    expect(response.status).toBe(499);
    expect(response.body).toBeNull();
    expect(getAuthenticatedUser).not.toHaveBeenCalled();
    expect(getFoodProviderDetail).not.toHaveBeenCalled();
  });

  it("passes the request signal to the provider and returns private results", async () => {
    const input = request();
    const food = { provider: "open_food_facts", providerId: "12345678" };
    vi.mocked(getFoodProviderDetail).mockResolvedValue(food as Awaited<ReturnType<typeof getFoodProviderDetail>>);

    const response = await GET(input, context);

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual(food);
    expect(getFoodProviderDetail).toHaveBeenCalledWith(
      "open_food_facts",
      "12345678",
      input.signal,
    );
  });

  it("returns an empty cancellation response when the provider request is aborted", async () => {
    const controller = new AbortController();
    vi.mocked(getFoodProviderDetail).mockImplementation(async (_provider, _providerId, signal) => {
      controller.abort();
      throw signal?.reason;
    });

    const response = await GET(request(controller.signal), context);

    expect(response.status).toBe(499);
    expect(response.body).toBeNull();
  });

  it("preserves provider errors when the request is not cancelled", async () => {
    vi.mocked(getFoodProviderDetail).mockRejectedValue(
      new FoodProviderError("That food was not found.", 404),
    );

    const response = await GET(request(), context);

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: "That food was not found." });
  });

  it("rejects a legacy USDA detail lookup before calling any provider", async () => {
    vi.mocked(getFoodProviderDetail).mockResolvedValue({ provider: "usda" } as Awaited<ReturnType<typeof getFoodProviderDetail>>);

    const response = await GET(
      new Request("http://localhost/api/nutrition/foods/usda/88"),
      legacyUsdaContext,
    );

    expect(response.status).toBe(400);
    expect(getFoodProviderDetail).not.toHaveBeenCalled();
  });
});
