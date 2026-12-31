import { afterEach, describe, expect, it, vi } from "vitest";

import { getFoodProviderDetail, lookupFoodBarcode } from "@/services/food-data";

const abortReason = () => new DOMException("The caller cancelled the request.", "AbortError");

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function expectUpstreamAbort(
  start: (signal: AbortSignal) => Promise<unknown>,
) {
  const controller = new AbortController();
  const reason = abortReason();
  let upstreamSignal: AbortSignal | undefined;
  const fetchMock = vi.fn(
    (_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        upstreamSignal = init?.signal as AbortSignal;
        if (upstreamSignal.aborted) {
          reject(upstreamSignal.reason);
          return;
        }
        upstreamSignal.addEventListener("abort", () => reject(upstreamSignal?.reason), {
          once: true,
        });
      }),
  );
  vi.stubGlobal("fetch", fetchMock);

  const result = start(controller.signal);
  expect(fetchMock).toHaveBeenCalledOnce();
  controller.abort(reason);

  await expect(result).rejects.toBe(reason);
  expect(upstreamSignal?.aborted).toBe(true);
}

describe("food provider detail cancellation", () => {
  it("blocks legacy USDA detail lookups without contacting the provider", async () => {
    vi.stubEnv("USDA_FDC_API_KEY", "test-only-key");
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({ fdcId: 88, description: "Old saved food", foodNutrients: [] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getFoodProviderDetail("usda", "88")).rejects.toMatchObject({
      status: 503,
      message: expect.stringContaining("USDA detail lookup is disabled"),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("aborts an Open Food Facts detail fetch when its caller cancels", async () => {
    await expectUpstreamAbort((signal) =>
      getFoodProviderDetail("open_food_facts", "12345678", signal),
    );
  });

  it("aborts an Open Food Facts barcode fetch when its caller cancels", async () => {
    await expectUpstreamAbort((signal) => lookupFoodBarcode("12345678", signal));
  });
});
