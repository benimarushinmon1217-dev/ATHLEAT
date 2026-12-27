import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(
    process.cwd(),
    "src",
    "features",
    "nutrition",
    "components",
    "nutrition-tracker.tsx",
  ),
  "utf8",
);

describe("nutrition page section order", () => {
  it("renders the summary, AI composer, search/custom foods row, then meal history", () => {
    const summary = source.indexOf('aria-labelledby="daily-summary-heading"');
    const aiComposer = source.indexOf("<AiMealComposer");
    const columns = source.indexOf('className="mt-7 grid gap-6 md:grid-cols-2"');
    const foodSearch = source.indexOf('aria-labelledby="food-search-heading"');
    const customFoods = source.indexOf("Custom foods");
    const mealHistory = source.indexOf('aria-labelledby="meal-history-heading"');

    expect(summary).toBeGreaterThan(-1);
    expect(aiComposer).toBeGreaterThan(summary);
    expect(columns).toBeGreaterThan(aiComposer);
    expect(foodSearch).toBeGreaterThan(columns);
    expect(customFoods).toBeGreaterThan(foodSearch);
    expect(mealHistory).toBeGreaterThan(customFoods);
  });

  it("uses a single-column mobile layout and equal responsive columns", () => {
    expect(source).toContain('className="mt-7 grid gap-6 md:grid-cols-2"');
    expect(source).toContain(
      'className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_180px_auto]"',
    );
    expect(source).toContain('aria-labelledby="food-search-heading"');
    expect(source).toContain("Custom foods");
  });

  it("lets the user change the historical date and retains the independently selected planner date", () => {
    expect(source).toMatch(/name="date"\s+key=\{localDate\}\s+defaultValue=\{localDate\}/);
    expect(source).toContain('type="hidden" name="planDate" value={planDate}');
    expect(source).toMatch(/id="barcode-tools"[\s\S]{0,190}lookupBarcode\(barcode\)/);
  });

  it("keeps the planner and saved-meal reset keys distinct when their dates match", () => {
    expect(source).toContain('key={`meal-planner-${planDate}`}');
    expect(source).toContain('key={`saved-meals-${localDate}`}');
  });
});
