import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(process.cwd(), "src", "app", "(app)", "page.tsx"),
  "utf8",
);

describe("dashboard data availability feedback", () => {
  it("announces failed meal-plan loads but keeps the empty state informational", () => {
    const start = source.indexOf('aria-labelledby="today-meal-plan"');
    const end = source.indexOf('aria-labelledby="upcoming-training"', start);
    const section = source.slice(start, end);

    expect(section).toMatch(
      /mealPlans\.error[\s\S]*?<p role="alert"[^>]*>Today’s plan couldn’t be loaded\.<\/p>/,
    );
    expect(section).toContain("Nothing planned for today.");
  });

  it("announces failed schedule loads but keeps the empty state informational", () => {
    const start = source.indexOf('aria-labelledby="upcoming-training"');
    const end = source.indexOf('aria-labelledby="overview-goals"', start);
    const section = source.slice(start, end);

    expect(section).toMatch(
      /!schedule\.available[\s\S]*?<p role="alert"[^>]*>The schedule couldn’t be loaded\.<\/p>/,
    );
    expect(section).toContain("Nothing scheduled for the next seven days.");
  });
});
