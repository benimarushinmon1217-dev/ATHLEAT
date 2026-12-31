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
  it("stacks calorie and macro content within the dashboard column", () => {
    const html = renderToStaticMarkup(createElement(TodayNutritionSummary, {
      logs: [],
      targets: { calories: 2200, protein_g: 120, carbohydrates_g: 275, fat_g: 70 },
    }));

    expect(html).toContain('class="mt-5 grid items-center gap-6"');
    expect(html).not.toContain("xl:grid-cols-[auto_1fr]");
    expect(html).not.toContain("lg:grid-cols-[auto_1fr]");
  });

  it("stacks long macro labels above values that may be partial", () => {
    const html = renderToStaticMarkup(createElement(TodayNutritionSummary, {
      logs: [food],
      targets: { calories: 2200, protein_g: 120, carbohydrates_g: 275, fat_g: 70 },
    }));

    expect(html).toContain('class="min-w-0"><div class="text-xs">');
    expect(html).toContain('<span class="block font-medium text-deep-ocean">Carbohydrates</span>');
    expect(html).toContain('<span class="mt-1 block break-words text-slate-600">— · partial / 275 g</span>');
    expect(html).not.toContain("flex items-center justify-between gap-2 text-xs");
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

  it("does not render macro progress bars when valid macro targets are zero", () => {
    const html = renderToStaticMarkup(createElement(TodayNutritionSummary, {
      logs: [food],
      targets: { calories: 1000, protein_g: 0, carbohydrates_g: 250, fat_g: 0 },
    }));

    expect(html).toContain("5 g / 0 g");
    expect(html).toContain("2 g / 0 g");
    expect(html).not.toContain('aria-label="Protein consumed"');
    expect(html).not.toContain('aria-label="Fat consumed"');
  });

  it("rounds stored fractional macro totals consistently for display", () => {
    const html = renderToStaticMarkup(createElement(TodayNutritionSummary, {
      logs: [{ ...food, protein_g: 1.15, carbohydrates_g: 2.25, fat_g: 1.15 }],
      targets: { calories: 1000, protein_g: 120, carbohydrates_g: 250, fat_g: 70 },
    }));

    expect(html).toContain("1.2 g / 120 g");
    expect(html).toContain("2.3 g / 250 g");
    expect(html).toContain("1.2 g / 70 g");
  });

  it("announces nutrition loading failures as alerts", () => {
    const html = renderToStaticMarkup(createElement(TodayNutritionSummary, {
      logs: [],
      targets: null,
      error: true,
    }));

    expect(html).toContain('role="alert"');
    expect(html).toContain("Today’s food logs could not be loaded.");
  });
});
