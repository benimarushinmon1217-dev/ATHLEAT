import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { FoodLog } from "@/domain/nutrition/types";
import { TodayNutritionSummary } from "./today-nutrition-summary";

const food = {
  meal_type: "breakfast",
  calories: null,
  protein_g: 5,
  carbohydrates_g: null,
  fat_g: 2,
} as FoodLog;

describe("dashboard nutrition summary", () => {
  it("keeps the calorie and macro sections stacked until wide layouts", () => {
    const html = renderToStaticMarkup(createElement(TodayNutritionSummary, {
      logs: [],
      targets: { calories: 2200, protein_g: 120, carbohydrates_g: 275, fat_g: 70 },
    }));

    expect(html).toContain("xl:grid-cols-[auto_1fr]");
    expect(html).not.toContain("lg:grid-cols-[auto_1fr]");
  });

  it("shows meal counts and keeps wholly unknown calories unavailable", () => {
    const html = renderToStaticMarkup(createElement(TodayNutritionSummary, {
      logs: [food, food],
      targets: { calories: 2200, protein_g: 120, carbohydrates_g: 275, fat_g: 70 },
    }));
    expect(html).toContain("Calories unavailable");
    expect(html).toContain("Remaining unavailable");
    expect(html).toContain("breakfast</span> · 2 entries");
    expect(html).not.toContain(">Partial · 0 kcal</p>");
  });
});
