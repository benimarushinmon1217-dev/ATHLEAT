import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MealPlanner } from "./meal-planner";
import { SavedMeals } from "./saved-meals";

const availablePlanWeek = [
  "2026-12-28",
  "2026-12-29",
  "2026-12-30",
  "2026-12-31",
  "2027-01-01",
  "2027-01-02",
  "2027-01-03",
].map((date) => ({ date, count: 0 }));

describe("nutrition data availability feedback", () => {
  it("announces an unavailable meal planner as an alert", () => {
    const html = renderToStaticMarkup(createElement(MealPlanner, {
      plans: [],
      meals: [],
      date: "2026-12-31",
      today: "2026-12-31",
      localDate: "2026-12-31",
      available: false,
      planWeek: availablePlanWeek,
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

  it("announces a failed consumed-food load without alerting the normal empty state", () => {
    const unavailable = renderToStaticMarkup(createElement(MealPlanner, {
      plans: [],
      meals: [],
      date: "2026-12-31",
      today: "2026-12-31",
      localDate: "2026-12-31",
      available: true,
      planWeek: availablePlanWeek,
      consumed: null,
      consumptionUnavailable: true,
    }));
    const empty = renderToStaticMarkup(createElement(MealPlanner, {
      plans: [],
      meals: [],
      date: "2026-12-31",
      today: "2026-12-31",
      localDate: "2026-12-31",
      available: true,
      planWeek: availablePlanWeek,
      consumed: null,
      consumptionUnavailable: false,
    }));

    expect(unavailable).toContain('role="alert"');
    expect(unavailable).toContain("Food logs are temporarily unavailable.");
    expect(empty).toContain("No food logged for this day.");
    expect(empty).not.toContain('role="alert"');
  });

  it("announces when weekly meal counts failed to load", () => {
    const html = renderToStaticMarkup(createElement(MealPlanner, {
      plans: [],
      meals: [],
      date: "2026-12-31",
      today: "2026-12-31",
      localDate: "2026-12-31",
      available: true,
      planWeek: null,
      consumed: null,
      consumptionUnavailable: false,
    }));

    expect(html).toContain('role="alert"');
    expect(html).toContain("Weekly meal counts are temporarily unavailable.");
  });
});
