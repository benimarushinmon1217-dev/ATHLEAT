import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/server", () => ({ getAuthenticatedUser: vi.fn() }));
vi.mock("@/services/ai/rate-limit", () => ({
  consumeAiQuota: vi.fn(),
}));
vi.mock("@/services/nutrition/food-estimation", () => ({
  interpretFoodDescription: vi.fn(),
}));

import { getAuthenticatedUser } from "@/lib/auth/server";
import { consumeAiQuota } from "@/services/ai/rate-limit";
import { interpretFoodDescription } from "@/services/nutrition/food-estimation";
import { POST } from "./route";

function request(description: string) {
  return new Request("http://localhost/api/nutrition/interpret", {
    method: "POST",
    body: JSON.stringify({ description }),
  });
}

describe("meal interpretation", () => {
  afterEach(() => vi.unstubAllEnvs());

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("OPENAI_API_KEY", "test-server-key");
    vi.mocked(getAuthenticatedUser).mockResolvedValue(
      { id: "meal-owner" } as Awaited<ReturnType<typeof getAuthenticatedUser>>,
    );
  });

  it("does not consume a request for invalid input", async () => {
    expect((await POST(request(" "))).status).toBe(400);
    expect(consumeAiQuota).not.toHaveBeenCalled();
    expect(interpretFoodDescription).not.toHaveBeenCalled();
  });

  it("does not consume AI quota when the provider is not configured", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");

    const response = await POST(request("100 g oats"));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: "AI meal interpretation is not configured. Food search and manual logging remain available.",
    });
    expect(consumeAiQuota).not.toHaveBeenCalled();
    expect(interpretFoodDescription).not.toHaveBeenCalled();
  });

  it("rejects oversized JSON before consuming quota", async () => {
    const response = await POST(new Request("http://localhost/api/nutrition/interpret", {
      method: "POST",
      body: JSON.stringify({ description: "100 g oats", extra: "x".repeat(16_000) }),
    }));

    expect(response.status).toBe(413);
    expect(consumeAiQuota).not.toHaveBeenCalled();
    expect(interpretFoodDescription).not.toHaveBeenCalled();
  });

  it("rejects an exhausted authenticated user before contacting the provider", async () => {
    vi.mocked(consumeAiQuota).mockResolvedValue(42);

    expect((await POST(request("100 g oats"))).status).toBe(429);
    expect(consumeAiQuota).toHaveBeenCalledOnce();
    expect(interpretFoodDescription).not.toHaveBeenCalled();
  });

  it("returns a service error when quota storage is unavailable without contacting the provider", async () => {
    vi.mocked(consumeAiQuota).mockResolvedValue(null);

    const response = await POST(request("100 g oats"));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: "AI usage limits are temporarily unavailable. You can still use food search.",
    });
    expect(consumeAiQuota).toHaveBeenCalledOnce();
    expect(interpretFoodDescription).not.toHaveBeenCalled();
  });

  it("returns private results when the user has quota", async () => {
    vi.mocked(consumeAiQuota).mockResolvedValue(0);
    vi.mocked(interpretFoodDescription).mockResolvedValue([]);

    const response = await POST(request(" 100 g oats "));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(interpretFoodDescription).toHaveBeenCalledWith("100 g oats");
  });
});
