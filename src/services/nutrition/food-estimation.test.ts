import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  FoodEstimationError,
  interpretFoodDescription,
  signFoodEstimate,
  verifyFoodEstimateToken,
} from "@/services/nutrition/food-estimation";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("server-side food estimation", () => {
  it("returns an explicit configuration error when the AI provider is absent", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    await expect(interpretFoodDescription("rice and eggs")).rejects.toMatchObject({
      name: "FoodEstimationError",
      status: 503,
    });
  });

  it("signs and verifies estimate facts while rejecting tampering", () => {
    vi.stubEnv("OPENAI_API_KEY", "test-server-key");
    const token = signFoodEstimate({
      name: "Boiled egg",
      quantity: 2,
      unit: "serving",
      calories: 150,
      proteinG: 12,
      carbohydratesG: 2,
      fatG: 10,
      confidence: "medium",
      notes: "Portion assumed.",
    });

    expect(verifyFoodEstimateToken(token)).toMatchObject({
      name: "Boiled egg",
      quantity: 2,
      calories: 150,
    });
    const [payload, signature] = token.split(".");
    expect(() =>
      verifyFoodEstimateToken(`${payload}x.${signature}`),
    ).toThrow(FoodEstimationError);
  });

  it("normalizes valid structured provider responses and marks assumed portions uncertain", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-server-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    foods: [
                      {
                        name: "Pork adobo",
                        quantity: 1,
                        unit: "serving",
                        calories: 320,
                        protein_g: 24,
                        carbohydrates_g: 8,
                        fat_g: 20,
                        confidence: "high",
                        quantity_assumed: true,
                        preparation: "Braised",
                        uncertainty: "Recipe and portion vary.",
                      },
                      {
                        name: "White rice",
                        quantity: 150,
                        unit: "g",
                        calories: 195,
                        protein_g: 4,
                        carbohydrates_g: 42,
                        fat_g: 0.4,
                        confidence: "high",
                        quantity_assumed: false,
                        preparation: "Cooked",
                        uncertainty: "",
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        ),
      ),
    );

    const foods = await interpretFoodDescription("one plate of pork adobo");
    expect(foods[0]).toMatchObject({
      name: "Pork adobo",
      confidence: "low",
      quantity_assumed: true,
    });
    expect(foods).toHaveLength(2);
    expect(foods[1]).toMatchObject({
      name: "White rice",
      quantity: 150,
      unit: "g",
    });
    expect(verifyFoodEstimateToken(foods[0]!.token).confidence).toBe("low");
  });

  it("aborts the upstream request when the caller disconnects", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-server-key");
    const controller = new AbortController();
    let upstreamSignal: AbortSignal | null | undefined;
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      const signal = init?.signal;
      upstreamSignal = signal;
      return new Promise<Response>((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const pending = interpretFoodDescription("100 g rice", controller.signal);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(upstreamSignal).toBeDefined();

    controller.abort();

    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(upstreamSignal?.aborted).toBe(true);
  });

  it("rejects invalid provider nutrition instead of returning invented defaults", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-server-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    foods: [
                      {
                        name: "Food",
                        quantity: 1,
                        unit: "serving",
                        calories: -1,
                        protein_g: 0,
                        carbohydrates_g: 0,
                        fat_g: 0,
                        confidence: "low",
                        quantity_assumed: false,
                        preparation: "",
                        uncertainty: "",
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        ),
      ),
    );

    await expect(interpretFoodDescription("some food")).rejects.toMatchObject({
      name: "FoodEstimationError",
      status: 502,
    });
  });
});
