import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("../schedule-actions", () => ({
  changeWorkoutSchedule: vi.fn(),
  createWorkoutSchedule: vi.fn(),
  startScheduledWorkout: vi.fn(),
}));

import { TrainingSchedule } from "./training-schedule";
import type { WorkoutScheduleEntry } from "../schedule-data";

const startedEntry: WorkoutScheduleEntry = {
  id: "schedule-1",
  local_date: "2026-12-31",
  kind: "workout",
  routine_id: "routine-1",
  routine_name: "Pull",
  workout_id: "workout-1",
  status: "started",
};

function renderSchedule({
  available = true,
  entries = [],
  hasActiveWorkout = false,
}: {
  available?: boolean;
  entries?: WorkoutScheduleEntry[];
  hasActiveWorkout?: boolean;
} = {}) {
  return renderToStaticMarkup(createElement(TrainingSchedule, {
    available,
    entries,
    routines: [],
    today: "2026-12-31",
    weekStart: "2026-12-28",
    weekOffset: 0,
    period: "week",
    hasActiveWorkout,
  }));
}

describe("training schedule dashboard states", () => {
  it("links a started schedule entry to the active workout", () => {
    const html = renderSchedule({ entries: [startedEntry] });

    expect(html).toContain('href="#active-workout-heading"');
    expect(html).toContain(">Resume workout</a>");
    expect(html).not.toContain(">Start</button>");
  });

  it("disables a planned start when another workout is active", () => {
    const plannedEntry: WorkoutScheduleEntry = {
      ...startedEntry,
      id: "schedule-2",
      workout_id: null,
      status: "planned",
    };
    const html = renderSchedule({ entries: [plannedEntry], hasActiveWorkout: true });

    expect(html).toMatch(/<button type="button"[^>]*disabled=""[^>]*>Start<\/button>/);
  });

  it("announces an unavailable schedule", () => {
    const html = renderSchedule({ available: false });

    expect(html).toContain('id="training-schedule" role="alert"');
    expect(html).toContain("The training schedule is temporarily unavailable.");
  });
});
