import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MealPlanner } from "./meal-planner";
import { SavedMeals } from "./saved-meals";

describe("nutrition data availability feedback", () => {
  it("announces an unavailable meal planner as an alert", () => {
    const html = renderToStaticMarkup(createElement(MealPlanner, {
      plans: [],
      meals: [],
      date: "2026-12-31",
      today: "2026-12-31",
      localDate: "2026-12-31",
      available: false,
      planWeek: null,
      consumed: null,
      consumptionUnavailable: false,
    }));

    expect(html).toContain('role="alert"');
    expect(html).toContain("Meal planning is temporarily unavailable.");
  });

  it("announces unavailable saved meals as an alert", () => {
    const html = renderToStaticMarkup(createElement(SavedMeals, {
      meals: [],
      localDate: "2026-12-31",
      today: "2026-12-31",
      hasLogs: false,
      available: false,
    }));

    expect(html).toContain('role="alert"');
    expect(html).toContain("Saved meals are temporarily unavailable.");
  });
});
