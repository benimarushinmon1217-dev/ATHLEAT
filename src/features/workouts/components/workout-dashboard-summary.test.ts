import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { WorkoutDashboardSummary } from "./workout-dashboard-summary";

describe("dashboard workout summary", () => {
  it("links empty and active dashboards to the matching workout targets", () => {
    const emptyHtml = renderToStaticMarkup(createElement(WorkoutDashboardSummary, {
      weekly: [],
      recent: null,
      hasActiveWorkout: false,
      error: false,
    }));
    const activeHtml = renderToStaticMarkup(createElement(WorkoutDashboardSummary, {
      weekly: [],
      recent: null,
      hasActiveWorkout: true,
      error: false,
    }));

    expect(emptyHtml).toContain('href="/workouts#start-workout-name"');
    expect(emptyHtml).toContain("No workouts recorded yet.");
    expect(activeHtml).toContain('href="/workouts#active-workout-heading"');
    expect(activeHtml).toContain(">Resume workout</a>");
  });

  it("announces workout history loading failures as alerts", () => {
    const html = renderToStaticMarkup(createElement(WorkoutDashboardSummary, {
      weekly: [],
      recent: null,
      hasActiveWorkout: false,
      error: true,
    }));

    expect(html).toContain('role="alert"');
    expect(html).toContain('href="/workouts"');
    expect(html).toContain(">Open workouts</a>");
    expect(html).toContain("Workout history could not be loaded.");
  });
});
