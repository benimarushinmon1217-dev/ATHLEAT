import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { assessGoalTrend } from "@/domain/progress/adaptive-goals";
import { buildProgressAnalytics, getProgressDates } from "@/domain/progress/analytics";
import { summarizePeriodReport } from "@/domain/progress/period-report";
import { ProgressDashboard } from "@/features/progress/components/progress-dashboard";
import type { ProgressView } from "@/features/progress/navigation";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/features/progress/checkin-actions", () => ({
  saveBodyProgressCheckin: vi.fn(),
  deleteBodyProgressCheckin: vi.fn(),
}));

const today = "2026-12-05";
const data = {
  timeZone: "Asia/Manila",
  measurements: [],
  goal: null,
  targets: [],
  foodLogs: [],
  workouts: [],
};
const analytics = buildProgressAnalytics({ ...data, dates: [today] });
const goalTrend = assessGoalTrend({
  today,
  weightHistory: [],
  nutritionDays: [],
  goal: null,
  goalStartDate: null,
});
const week = {
  kind: "week",
  start: "2026-11-23",
  endExclusive: "2026-11-30",
} as const;
const reports = [summarizePeriodReport(
  week,
  buildProgressAnalytics({ ...data, dates: getProgressDates(week.start, week.endExclusive) }),
)];

function renderView(view: ProgressView) {
  return renderToStaticMarkup(createElement(ProgressDashboard, {
    analytics,
    comparisonAnalytics: null,
    goalTrend,
    profileMaintenanceCalories: null,
    reports,
    preferredUnits: "metric",
    range: "7d",
    today,
    view,
  }));
}

describe("Progress dashboard views", () => {
  it("keeps the overview focused and links to the body check-in control", () => {
    const overview = renderView("overview");
    expect(overview).toContain("Performance insights");
    expect(overview).toContain('href="/progress?view=body&amp;range=7d#log-check-in"');
    expect(overview).not.toContain("Weight trend and goal trajectory");
    expect(overview).not.toContain("Muscle activity");
    expect(overview).not.toContain("Activity reports");
    const body = renderView("body");
    expect(body).toContain('id="log-check-in"');
    expect(body).toContain("Weight history");
    expect(body).toContain("7-day weight trend");
  });

  it("shows reports independently from the navigation range and marks the selected section", () => {
    const report = renderView("reports");
    expect(report).toContain("Activity reports");
    expect(report).toContain("Last complete week");
    expect(report).toContain("Nov 23, 2026 – Nov 29, 2026");
    expect(report).toMatch(/<a\b(?=[^>]*aria-current="page")(?=[^>]*href="\/progress\?view=reports&amp;range=7d")[^>]*>Reports<\/a>/);
    expect(report).not.toContain('aria-label="Progress date range"');
    expect(report).not.toContain("Performance insights");
  });

  it("gives training, nutrition and goals their own report surfaces", () => {
    expect(renderView("training")).toContain("Muscle activity");
    expect(renderView("training")).not.toContain("Nutrition trends");
    expect(renderView("nutrition")).toContain("Nutrition trends");
    expect(renderView("goals")).toContain("Weight trend and goal trajectory");
  });
});
