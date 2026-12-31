import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { runCheckinActionSafely } from "./checkin-action-safety";

const managerSource = readFileSync(
  join(
    process.cwd(),
    "src",
    "features",
    "progress",
    "components",
    "checkin-manager.tsx",
  ),
  "utf8",
);

describe("Progress check-in action feedback", () => {
  it("preserves a normal action result", async () => {
    await expect(
      runCheckinActionSafely(async () => ({ ok: true, data: { id: "checkin-1" } })),
    ).resolves.toEqual({ ok: true, data: { id: "checkin-1" } });
  });

  it("turns a rejected server action into visible retry feedback", async () => {
    await expect(
      runCheckinActionSafely(async () => {
        throw new TypeError("fetch failed");
      }),
    ).resolves.toEqual({
      ok: false,
      error: "The request could not be confirmed. Check your connection and try again.",
    });
  });

  it("runs both check-in writes through the safe action wrapper", () => {
    expect(managerSource).toMatch(
      /runCheckinActionSafely\(\(\) =>\s*saveBodyProgressCheckin\(values, editing\?\.id\)/,
    );
    expect(managerSource).toMatch(
      /runCheckinActionSafely\(\(\) =>\s*deleteBodyProgressCheckin\(\{ checkInId: checkIn\.id \}\)/,
    );
  });
});
