import { describe, expect, it } from "vitest";

import { progressCheckinHref, progressHref, readProgressSelection } from "@/features/progress/navigation";

describe("Progress view navigation", () => {
  it("defaults the legacy Progress URL to the overview and keeps explicit ranges", () => {
    expect(readProgressSelection({})).toEqual({ view: "overview", range: "30d" });
    expect(readProgressSelection({ range: "12m" })).toEqual({ view: "overview", range: "12m" });
    expect(progressHref({ view: "overview", range: "30d" })).toBe("/progress");
  });

  it("preserves the selected date range when opening a detail section", () => {
    const href = new URL(progressHref({ view: "training", range: "90d" }), "https://athleat.test");
    expect(readProgressSelection(Object.fromEntries(href.searchParams))).toEqual({
      view: "training",
      range: "90d",
    });
    expect(progressHref({ view: "reports", range: "30d" })).toBe("/progress?view=reports");
  });

  it("falls back for unsupported selections and uses the first repeated value", () => {
    expect(readProgressSelection({ view: "unknown", range: "tomorrow" })).toEqual({
      view: "overview",
      range: "30d",
    });
    expect(readProgressSelection({ view: ["nutrition", "goals"], range: ["7d", "90d"] })).toEqual({
      view: "nutrition",
      range: "7d",
    });
  });

  it("opens the check-in control in the body section with the range intact", () => {
    expect(progressCheckinHref()).toBe("/progress?view=body#log-check-in");
    expect(progressCheckinHref("all")).toBe("/progress?view=body&range=all#log-check-in");
  });
});
