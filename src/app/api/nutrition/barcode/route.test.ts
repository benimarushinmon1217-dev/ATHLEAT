import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/server", () => ({ getAuthenticatedUser: vi.fn() }));
vi.mock("@/services/food-data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/food-data")>();
  return { ...actual, lookupFoodBarcode: vi.fn() };
});

import { getAuthenticatedUser } from "@/lib/auth/server";
import { FoodProviderError, lookupFoodBarcode } from "@/services/food-data";
import { GET } from "./route";

function request(signal?: AbortSignal) {
  return new Request("http://localhost/api/nutrition/barcode?code=12345678", { signal });
}

describe("nutrition barcode route", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getAuthenticatedUser).mockResolvedValue(
      { id: "nutrition-owner" } as Awaited<ReturnType<typeof getAuthenticatedUser>>,
    );
  });

  it("does not authenticate or look up a barcode after cancellation", async () => {
    const controller = new AbortController();
    controller.abort();

    const response = await GET(request(controller.signal));

    expect(response.status).toBe(499);
    expect(response.body).toBeNull();
    expect(getAuthenticatedUser).not.toHaveBeenCalled();
    expect(lookupFoodBarcode).not.toHaveBeenCalled();
  });

  it("passes the request signal to the provider and returns private results", async () => {
    const input = request();
    const food = { provider: "open_food_facts", providerId: "12345678" };
    vi.mocked(lookupFoodBarcode).mockResolvedValue(food as Awaited<ReturnType<typeof lookupFoodBarcode>>);

    const response = await GET(input);

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual(food);
    expect(lookupFoodBarcode).toHaveBeenCalledWith("12345678", input.signal);
  });

  it("returns an empty cancellation response when the provider request is aborted", async () => {
    const controller = new AbortController();
    vi.mocked(lookupFoodBarcode).mockImplementation(async (_barcode, signal) => {
      controller.abort();
      throw signal?.reason;
    });

    const response = await GET(request(controller.signal));

    expect(response.status).toBe(499);
    expect(response.body).toBeNull();
  });

  it("preserves provider errors when the request is not cancelled", async () => {
    vi.mocked(lookupFoodBarcode).mockRejectedValue(
      new FoodProviderError("No product matched that barcode.", 404),
    );

    const response = await GET(request());

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: "No product matched that barcode." });
  });
});
