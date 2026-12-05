import { describe, expect, it } from "vitest";

import { getWorkoutPeriodBounds } from "@/domain/workouts/date-range";

describe("workout history date ranges", () => {
  it("uses a Monday local week start and next local midnight", () => {
    const range = getWorkoutPeriodBounds(
      "2026-03-08",
      "America/Los_Angeles",
      "week",
    );
    expect(range.startDate).toBe("2026-03-02");
    expect(range.endDate).toBe("2026-03-09");
    expect(range.start.toISOString()).toBe("2026-03-02T08:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-03-09T07:00:00.000Z");
  });

  it("uses the first of the month while keeping the current local day in range", () => {
    const range = getWorkoutPeriodBounds(
      "2026-11-06",
      "Asia/Manila",
      "month",
    );
    expect(range.startDate).toBe("2026-11-01");
    expect(range.start.toISOString()).toBe("2026-10-31T16:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-11-06T16:00:00.000Z");
  });
});
