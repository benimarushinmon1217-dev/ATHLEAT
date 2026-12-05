import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
}));

import { consumeAiQuota } from "./rate-limit";

describe("durable AI quota", () => {
  it("delegates every request to the shared database without a supplied user ID", async () => {
    const rpc = vi.fn()
      .mockResolvedValueOnce({ data: 0, error: null })
      .mockResolvedValueOnce({ data: 237, error: null });
    const client = { rpc };
    await expect(Promise.all([consumeAiQuota(client), consumeAiQuota(client)])).resolves.toEqual([0, 237]);
    expect(rpc.mock.calls).toEqual([["consume_ai_quota"], ["consume_ai_quota"]]);
  });

  it.each([
    { data: null, error: { message: "database unavailable" } },
    { data: -1, error: null },
    { data: 1.5, error: null },
  ])("fails closed when no valid result is available", async (result) => {
    await expect(consumeAiQuota({ rpc: vi.fn().mockResolvedValue(result) })).resolves.toBeNull();
  });

  it("fails closed when the RPC throws", async () => {
    await expect(consumeAiQuota({
      rpc: vi.fn().mockRejectedValue(new Error("network")),
    })).resolves.toBeNull();
  });
});
