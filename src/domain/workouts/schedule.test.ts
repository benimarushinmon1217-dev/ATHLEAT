import { describe, expect, it } from "vitest";

import { getWeeklyScheduleDates, getWorkoutScheduleStatus, summarizeWorkoutSchedule } from "./schedule";

describe("training schedule", () => {
  it("repeats on the selected weekday across DST, month, and year boundaries", () => {
    expect(getWeeklyScheduleDates("2026-03-05", 3)).toEqual(["2026-03-05", "2026-03-12", "2026-03-19"]);
    expect(getWeeklyScheduleDates("2026-12-24", 3)).toEqual(["2026-12-24", "2026-12-31", "2027-01-07"]);
  });

  it("requires real dates and bounds the number of entries", () => {
    expect(getWeeklyScheduleDates("2026-02-29", 2)).toEqual([]);
    expect(getWeeklyScheduleDates("2026-12-24", 13)).toEqual([]);
    expect(getWeeklyScheduleDates("9999-12-31", 2)).toEqual([]);
  });

  it("distinguishes planned, missed, skipped, started, completed, and rest days", () => {
    const entry = { kind: "workout" as const, skipped: false, local_date: "2026-12-05" };
    const today = "2026-12-06";
    expect(getWorkoutScheduleStatus(entry, "2026-12-05")).toBe("planned");
    expect(getWorkoutScheduleStatus(entry, today)).toBe("missed");
    expect(getWorkoutScheduleStatus({ ...entry, skipped: true }, today)).toBe("skipped");
    expect(getWorkoutScheduleStatus(entry, today, "in_progress")).toBe("started");
    expect(getWorkoutScheduleStatus(entry, today, "completed")).toBe("completed");
    expect(getWorkoutScheduleStatus({ ...entry, kind: "rest" }, today)).toBe("rest");
  });

  it("keeps rest days out of weekly workout completion totals", () => {
    expect(summarizeWorkoutSchedule([
      { status: "completed" }, { status: "started" }, { status: "missed" }, { status: "rest" }, { status: "skipped" },
    ])).toEqual({ workouts: 4, completed: 1, missed: 1, skipped: 1 });
  });
});
