import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getOpenFoodFactsProduct,
  searchOpenFoodFacts,
} from "@/services/food-data/open-food-facts";
import {
  getUSDAFood,
  searchUSDAFoods,
} from "@/services/food-data/usda";
import { searchFoodProviders } from "@/services/food-data";

let fakeTime = Date.now();

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(fakeTime);
});

afterEach(async () => {
  await vi.advanceTimersByTimeAsync(61_000);
  fakeTime = Date.now();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("USDA FoodData Central adapter", () => {
  it("normalizes food search data while preserving id, data type, and attribution", async () => {
    vi.stubEnv("USDA_FDC_API_KEY", "test-only-key");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          foods: [
            {
              fdcId: 12345,
              description: "Oats, rolled",
              dataType: "Foundation",
              foodNutrients: [
                { nutrientId: 1008, value: 150, unitName: "KCAL" },
                { nutrientId: 1003, value: 10, unitName: "G" },
                { nutrientId: 1005, value: 20, unitName: "G" },
                { nutrientId: 1004, value: 5, unitName: "G" },
              ],
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const [food] = await searchUSDAFoods("rolled oats");

    expect(food).toMatchObject({
      provider: "usda",
      providerId: "12345",
      dataType: "Foundation",
      name: "Oats, rolled",
      nutrientBasis: "per_100g",
      basisQuantity: 100,
      basisUnit: "g",
      nutrients: {
        calories: 150,
        proteinG: 10,
        carbohydratesG: 20,
        fatG: 5,
      },
      attribution: expect.stringContaining("FoodData Central"),
    });
    const requestUrl = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(requestUrl.searchParams.get("api_key")).toBe("test-only-key");
  });

  it("reports missing API configuration instead of returning fake search results", async () => {
    vi.stubEnv("USDA_FDC_API_KEY", "");

    await expect(searchUSDAFoods("rice")).rejects.toThrow(
      "USDA_FDC_API_KEY",
    );
  });

  it("converts kilojoules and preserves unavailable nutrients on detail lookup", async () => {
    vi.stubEnv("USDA_FDC_API_KEY", "test-only-key");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            fdcId: 88,
            description: "Plain food",
            dataType: "SR Legacy",
            foodNutrients: [
              {
                nutrient: { id: 1062, unitName: "kJ" },
                amount: 418.4,
              },
              { nutrient: { id: 1003, unitName: "g" }, amount: 4 },
            ],
          }),
          { status: 200 },
        ),
      ),
    );

    const food = await getUSDAFood("88");
    expect(food.nutrients).toEqual({
      calories: 100,
      proteinG: 4,
      carbohydratesG: null,
      fatG: null,
    });
  });
});

describe("Open Food Facts adapter", () => {
  it("reads v3.6 aggregate nutrients on their stated basis without treating estimates as label values", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({
      status: "success",
      product: {
        code: "12345678",
        product_name: "Example drink",
        nutriments: {},
        nutrition: {
          aggregated_set: {
            preparation: "as_sold",
            per: "100ml",
            nutrients: {
              "energy-kj": { unit: "kJ", value: 418.4, source: "packaging" },
              proteins: { unit: "g", value: 0, source: "packaging" },
              carbohydrates: { unit: "g", value: 3, source: "estimate" },
              fat: { unit: "g", value: 0.5, modifier: "<", source: "packaging" },
            },
          },
        },
      },
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getOpenFoodFactsProduct("12345678")).resolves.toMatchObject({
      nutrientBasis: "per_100ml",
      basisQuantity: 100,
      basisUnit: "ml",
      servingDescription: "Per 100 ml",
      nutrients: { calories: 100, proteinG: 0, carbohydratesG: null, fatG: null },
    });
    const [url] = fetchMock.mock.calls[0];
    expect(url.pathname).toContain("/api/v3.6/product/");
    expect(url.searchParams.get("fields").split(",")).toContain("nutrition");
  });

  it("falls back to as-sold label nutrients when aggregate preparation is unsupported", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
      status: "success",
      product: {
        code: "12345678",
        product_name: "Prepared soup",
        nutriments: {
          "energy-kcal_100g": 64,
          proteins_100g: 2.5,
          carbohydrates_100g: 8,
          fat_100g: 1.5,
        },
        nutrition: {
          aggregated_set: {
            preparation: "as_prepared",
            per: "serving",
            nutrients: {
              "energy-kcal": { unit: "kcal", value: 110, source: "packaging" },
              proteins: { unit: "g", value: 5, source: "packaging" },
            },
          },
        },
      },
    })));

    await expect(getOpenFoodFactsProduct("12345678")).resolves.toMatchObject({
      nutrientBasis: "per_100g",
      basisQuantity: 100,
      basisUnit: "g",
      nutrients: { calories: 64, proteinG: 2.5, carbohydratesG: 8, fatG: 1.5 },
    });
  });

  it("normalizes per-100-g product values and retains missing nutrients as null", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            products: [
              {
                code: "12345678",
                product_name: "Packaged cereal",
                brands: "Example brand",
                serving_size: "30 g",
                serving_quantity: "30",
                nutriments: {
                  "energy-kcal_100g": 250,
                  proteins_100g: 8,
                  carbohydrates_100g: 40,
                },
              },
            ],
          }),
          { status: 200 },
        ),
      ),
    );

    const [food] = await searchOpenFoodFacts("cereal");

    expect(food).toMatchObject({
      provider: "open_food_facts",
      providerId: "12345678",
      barcode: "12345678",
      brand: "Example brand",
      nutrientBasis: "per_100g",
      servingSize: 30,
      servingUnit: "g",
      nutrients: {
        calories: 250,
        proteinG: 8,
        carbohydratesG: 40,
        fatG: null,
      },
      attribution: expect.stringContaining("Open Food Facts"),
    });
  });

  it("looks up entered barcodes and rejects products without nutrition facts", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            status: "success",
            product: {
              code: "12345678",
              product_name: "Snack",
              nutriments: { "energy-kcal_serving": 80 },
            },
          }),
          { status: 200 },
        ),
      ),
    );

    const food = await getOpenFoodFactsProduct("12345678");
    expect(food.nutrientBasis).toBe("per_serving");
    expect(food.nutrients.calories).toBe(80);
    await expect(getOpenFoodFactsProduct("bad-code")).rejects.toThrow(
      "valid product barcode",
    );
  });

  it("does not interpret empty nutrient strings as zero", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            products: [
              {
                code: "87654321",
                product_name: "Partially labeled",
                nutriments: {
                  "energy-kcal_100g": "",
                  proteins_100g: "0",
                  carbohydrates_100g: "",
                  fat_100g: null,
                },
              },
            ],
          }),
          { status: 200 },
        ),
      ),
    );

    const [food] = await searchOpenFoodFacts("partially labeled");
    expect(food.nutrients).toEqual({
      calories: null,
      proteinG: 0,
      carbohydratesG: null,
      fatG: null,
    });
  });

  it("preserves packaged-product nutrition reported per 100 ml", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            products: [
              {
                code: "99887766",
                product_name: "Oat drink",
                serving_size: "250 ml",
                serving_quantity: "250",
                nutriments: {
                  "energy-kcal_100ml": 42,
                  proteins_100ml: 1.1,
                  carbohydrates_100ml: 6.7,
                  fat_100ml: 1.2,
                },
              },
            ],
          }),
          { status: 200 },
        ),
      ),
    );

    const [food] = await searchOpenFoodFacts("oat drink");
    expect(food).toMatchObject({
      nutrientBasis: "per_100ml",
      basisQuantity: 100,
      basisUnit: "ml",
      servingSize: 250,
      servingUnit: "ml",
      nutrients: {
        calories: 42,
        proteinG: 1.1,
        carbohydratesG: 6.7,
        fatG: 1.2,
      },
    });
  });

  it("distinguishes a missing barcode from a malformed product response", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(json({ status: "failure" }, 404))
      .mockResolvedValueOnce(json({ message: "Temporary gateway response" })));

    await expect(getOpenFoodFactsProduct("12345678")).rejects.toMatchObject({
      status: 404, message: expect.stringContaining("matched that barcode"),
    });
    await expect(getOpenFoodFactsProduct("12345678")).rejects.toMatchObject({
      status: 502, message: expect.stringContaining("unexpected response"),
    });
  });
});

describe("local Philippines food search", () => {
  it("uses Open Food Facts alone for all-provider searches in local Philippines mode", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({
      products: [{
        code: "12345678", product_name: "Oats",
        nutriments: { "energy-kcal_100g": 370 },
      }],
    }));
    vi.stubGlobal("fetch", fetchMock);

    const { results, errors } = await searchFoodProviders("philippines local oat mix", "all");
    expect(results).toMatchObject([{ name: "Oats", provider: "open_food_facts" }]);
    expect(errors).toEqual({});
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(new URL(String(fetchMock.mock.calls[0]?.[0])).hostname).toBe("world.openfoodfacts.org");
  });

  it("keeps distinct sequential queries attached to their own mocked results", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const query = new URL(String(input)).searchParams.get("search_terms");
      const name = query === "mango sequence fixture" ? "Mock mango snack" : "Mock ube drink";
      const code = query === "mango sequence fixture" ? "11111111" : "22222222";
      return json({
        products: [{ code, product_name: name, nutriments: { "energy-kcal_100g": 120 } }],
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const mango = await searchOpenFoodFacts("mango sequence fixture");
    const ubeSearch = searchOpenFoodFacts("ube sequence fixture");
    await vi.advanceTimersByTimeAsync(6_100);
    const ube = await ubeSearch;

    expect(mango.map(({ name }) => name)).toEqual(["Mock mango snack"]);
    expect(ube.map(({ name }) => name)).toEqual(["Mock ube drink"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not call USDA when a legacy search request explicitly selects it", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(searchFoodProviders("rice", "usda")).rejects.toMatchObject({
      status: 503,
      message: expect.stringContaining("disabled for ATHLEAT's local Philippines setup"),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("treats an empty products list as a successful search and a missing list as an upstream error", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(json({ products: [] }))
      .mockResolvedValueOnce(json({ count: 0 })));

    await expect(searchOpenFoodFacts("oats")).resolves.toEqual([]);
    await vi.advanceTimersByTimeAsync(6_100);
    await expect(searchOpenFoodFacts("unrelated malformed fixture")).rejects.toMatchObject({ status: 502 });
  });

  it("reuses successful normalized searches without another upstream request", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({
      products: [{
        code: "12345679", product_name: "Rolled oats",
        nutriments: { "energy-kcal_100g": 370 },
      }],
    }));
    vi.stubGlobal("fetch", fetchMock);

    const first = await searchOpenFoodFacts("local cache fixture oats");
    const repeated = await searchOpenFoodFacts("  LOCAL   CACHE FIXTURE OATS ");

    expect(repeated).toEqual(first);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("shares one in-flight request for normalized duplicate searches", async () => {
    let resolveResponse!: (response: Response) => void;
    const pendingResponse = new Promise<Response>((resolve) => {
      resolveResponse = resolve;
    });
    const fetchMock = vi.fn().mockReturnValue(pendingResponse);
    vi.stubGlobal("fetch", fetchMock);

    const first = searchOpenFoodFacts("local in-flight cache fixture");
    const duplicate = searchOpenFoodFacts("  LOCAL  IN-FLIGHT CACHE FIXTURE ");
    await Promise.resolve();
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledOnce();

    resolveResponse(json({ products: [] }));
    await expect(Promise.all([first, duplicate])).resolves.toEqual([[], []]);
  });

  it("aborts the upstream search when its caller cancels", async () => {
    const controller = new AbortController();
    let upstreamSignal: AbortSignal | undefined;
    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          upstreamSignal = init?.signal as AbortSignal;
          upstreamSignal.addEventListener(
            "abort",
            () => reject(upstreamSignal?.reason),
            { once: true },
          );
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const search = searchFoodProviders(
      "local abort fixture",
      "open_food_facts",
      controller.signal,
    );
    controller.abort();

    await expect(search).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(upstreamSignal).toBeUndefined();
  });

  it("preserves cancellation while reading the upstream response body", async () => {
    const controller = new AbortController();
    let upstreamSignal: AbortSignal | undefined;
    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      upstreamSignal = init?.signal as AbortSignal;
      return Promise.resolve({
        ok: true,
        json: () =>
          new Promise<unknown>((_resolve, reject) => {
            if (upstreamSignal?.aborted) {
              reject(upstreamSignal.reason);
              return;
            }
            upstreamSignal?.addEventListener(
              "abort",
              () => reject(upstreamSignal?.reason),
              { once: true },
            );
          }),
      } as Response);
    });
    vi.stubGlobal("fetch", fetchMock);

    const search = searchFoodProviders(
      "local body abort fixture",
      "open_food_facts",
      controller.signal,
    );
    await Promise.resolve();
    controller.abort();

    await expect(search).rejects.toMatchObject({ name: "AbortError" });
  });

  it("keeps one caller's cancellation from cancelling another search", async () => {
    const firstController = new AbortController();
    const secondController = new AbortController();
    const resolveResponses: Array<(response: Response) => void> = [];
    let upstreamSignal: AbortSignal | undefined;
    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          resolveResponses.push(resolve);
          const signal = init?.signal as AbortSignal;
          upstreamSignal = signal;
          signal.addEventListener("abort", () => reject(signal.reason), {
            once: true,
          });
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const first = searchFoodProviders(
      "local independent abort fixture",
      "open_food_facts",
      firstController.signal,
    );
    const second = searchFoodProviders(
      "local independent abort fixture",
      "open_food_facts",
      secondController.signal,
    );
    firstController.abort();

    await expect(first).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(upstreamSignal?.aborted).toBe(false);
    resolveResponses[0]?.(json({ products: [] }));
    await expect(second).resolves.toEqual({ results: [], errors: {} });
  });

  it("does not cache failed provider responses", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ message: "temporary upstream error" }, 500))
      .mockResolvedValueOnce(json({ products: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(searchOpenFoodFacts("local cache failure fixture")).rejects.toMatchObject({ status: 502 });
    await vi.advanceTimersByTimeAsync(6_100);
    await expect(searchOpenFoodFacts("local cache failure fixture")).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reports a timed-out search as retryable and does not cache it", async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new DOMException("The operation timed out.", "TimeoutError"))
      .mockResolvedValueOnce(json({ products: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(searchOpenFoodFacts("local timeout fixture"))
      .rejects.toMatchObject({
        status: 502,
        message: "Open Food Facts could not be reached. Try again shortly.",
      });
    await vi.advanceTimersByTimeAsync(6_100);
    await expect(searchOpenFoodFacts("local timeout fixture")).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("pauses new provider requests for a minute after a rate-limit response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ message: "temporarily limited" }, 429));
    vi.stubGlobal("fetch", fetchMock);

    await expect(searchOpenFoodFacts("local rate-limit fixture one")).rejects.toMatchObject({ status: 429 });
    await expect(searchOpenFoodFacts("local rate-limit fixture two")).rejects.toMatchObject({ status: 429 });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("resumes distinct provider searches after the rate-limit cooldown expires", async () => {
    vi.resetModules();
    const { searchOpenFoodFacts: freshSearch } = await import("./open-food-facts");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ message: "temporarily limited" }, 429))
      .mockResolvedValueOnce(json({ products: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(freshSearch("cooldown recovery first fixture"))
      .rejects.toMatchObject({ status: 429 });
    await expect(freshSearch("cooldown recovery during fixture"))
      .rejects.toMatchObject({ status: 429 });
    expect(fetchMock).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(60_000);
    await expect(freshSearch("cooldown recovery after fixture")).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("rejects distinct searches already queued when a provider rate limit starts", async () => {
    vi.resetModules();
    const { searchOpenFoodFacts: freshSearch } = await import("./open-food-facts");
    let resolveFirstResponse!: (response: Response) => void;
    const firstResponse = new Promise<Response>((resolve) => {
      resolveFirstResponse = resolve;
    });
    const fetchMock = vi.fn()
      .mockReturnValueOnce(firstResponse)
      .mockResolvedValue(json({ products: [] }));
    vi.stubGlobal("fetch", fetchMock);

    const first = freshSearch("queued cooldown first fixture");
    await Promise.resolve();
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledOnce();

    const queued = freshSearch("queued cooldown second fixture");
    let queuedError: unknown;
    let queuedSettled = false;
    void queued.catch((error: unknown) => {
      queuedError = error;
      queuedSettled = true;
    });
    await Promise.resolve();
    await Promise.resolve();

    resolveFirstResponse(json({ message: "temporarily limited" }, 429));
    await expect(first).rejects.toMatchObject({ status: 429 });
    await vi.advanceTimersByTimeAsync(0);

    expect(queuedSettled).toBe(true);
    expect(queuedError).toMatchObject({ status: 429 });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("paces Open Food Facts searches at ten per minute and skips cancelled queued searches", async () => {
    vi.resetModules();
    const { searchOpenFoodFacts: freshSearch } = await import("./open-food-facts");
    const starts: number[] = [];
    const searchTerms: string[] = [];
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      starts.push(Date.now());
      searchTerms.push(new URL(String(input)).searchParams.get("search_terms") ?? "");
      return Promise.resolve(json({ products: [] }));
    });
    vi.stubGlobal("fetch", fetchMock);

    const firstSearches = Promise.all(
      Array.from({ length: 15 }, (_, index) => freshSearch(`rate budget fixture ${index}`)),
    );
    await vi.advanceTimersByTimeAsync(85_400);
    await firstSearches;
    expect(fetchMock).toHaveBeenCalledTimes(15);
    expect(new Set(searchTerms).size).toBe(15);
    expect(starts.every((time, index) => index === 0 || time - starts[index - 1]! >= 6_100)).toBe(true);

    const controller = new AbortController();
    const cancelled = freshSearch("cancel queued rate budget fixture", controller.signal);
    await Promise.resolve();
    await Promise.resolve();
    controller.abort();
    await expect(cancelled).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock).toHaveBeenCalledTimes(15);

    const queued = freshSearch("queued rate budget fixture");
    await Promise.resolve();
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(15);
    await vi.advanceTimersByTimeAsync(6_100);
    await expect(queued).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(16);
  });
});
