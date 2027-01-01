import { describe, expect, it } from "vitest";
import { getCalendarWindow, getTrainingCalendarHref, groupCalendarActivity } from "./calendar-window";

describe("activity calendar", () => {
  it("keeps week navigation on Monday across a year boundary", () => {
    expect(getCalendarWindow("2027-01-01", "2026-12-05", "week")).toMatchObject({
      start: "2026-12-28", end: "2027-01-04", previous: "2026-12-25", next: "2027-01-08",
      dates: ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"],
    });
  });

  it("includes leap day, clamps month navigation, and rejects invalid dates", () => {
    expect(getCalendarWindow("2028-01-31", "2026-12-05", "month").next).toBe("2028-02-29");
    const february = getCalendarWindow("2028-02-30", "2028-02-04", "month");
    expect(february.selected).toBe("2028-02-04");
    expect(february.dates.at(-1)).toBe("2028-02-29");
  });

  it("stops period navigation at the supported date boundaries", () => {
    expect(getCalendarWindow("1900-01-01", "2026-12-05", "month").previous).toBeNull();
    expect(getCalendarWindow("1900-01-01", "2026-12-05", "week").previous).toBeNull();
    expect(getCalendarWindow("2100-12-31", "2026-12-05", "month").next).toBeNull();
    expect(getCalendarWindow("2100-12-31", "2026-12-05", "week").next).toBeNull();
  });

  it("keeps schedules and completed activity separate on the same calendar day", () => {
    const entries = [
      { date: "2026-12-05", kind: "schedule", label: "Planned upper body" },
      { date: "2026-12-05", kind: "workout", label: "Finished lower body" },
      { date: "2026-12-05", kind: "meal_plan", label: "Planned lunch" },
      { date: "2026-12-05", kind: "food", label: "Nutrition logged" },
    ] as const;
    expect(groupCalendarActivity(entries).get("2026-12-05")).toEqual(entries);
    expect(groupCalendarActivity(entries).has("2026-12-06")).toBe(false);
  });

  it("deep-links to the local scheduled week without leaking unusable offsets", () => {
    expect(getTrainingCalendarHref("2026-12-08", "2026-12-06")).toBe("/workouts?scheduleWeek=1#training-schedule");
    expect(getTrainingCalendarHref("2025-01-01", "2026-12-06")).toBe("/workouts#training-schedule");
  });
});
