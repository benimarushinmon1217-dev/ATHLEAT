import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { WorkoutDashboardSummary } from "./workout-dashboard-summary";

describe("dashboard workout summary", () => {
  it("announces workout history loading failures as alerts", () => {
    const html = renderToStaticMarkup(createElement(WorkoutDashboardSummary, {
      weekly: [],
      recent: null,
      hasActiveWorkout: false,
      error: true,
    }));

    expect(html).toContain('role="alert"');
    expect(html).toContain("Workout history could not be loaded.");
  });
});
