import { describe, expect, it } from "vitest";

import { runProfileSaveSafely } from "./action-safety";

describe("runProfileSaveSafely", () => {
  it("preserves the profile action result", async () => {
    await expect(
      runProfileSaveSafely(async () => ({ ok: true })),
    ).resolves.toEqual({ ok: true });
  });

  it("resolves a rejected save with retry feedback so pending can settle", async () => {
    await expect(
      runProfileSaveSafely(async () => {
        throw new Error("network unavailable");
      }),
    ).resolves.toEqual({
      ok: false,
      error: "The request could not be confirmed. Check your connection and try again.",
    });
  });
});
