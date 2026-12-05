import { describe, expect, it } from "vitest";

import { buildProgressAnalytics, getProgressDates } from "@/domain/progress/analytics";
import { getCompletedReportBounds, summarizePeriodReport } from "@/domain/progress/period-report";

describe("completed local period reporting", () => {
  it("uses the previous Monday–Sunday and previous calendar month at a year boundary", () => {
    expect(getCompletedReportBounds("2027-01-04")).toEqual([
      { kind: "week", start: "2026-12-28", endExclusive: "2027-01-04" },
      { kind: "month", start: "2026-12-01", endExclusive: "2027-01-01" },
    ]);
    expect(getCompletedReportBounds("2028-03-01")[1]).toEqual({
      kind: "month",
      start: "2028-02-01",
      endExclusive: "2028-03-01",
    });
  });

  it("reports missing values separately from zero recorded intake or load", () => {
    const period = getCompletedReportBounds("2026-12-05")[0]!;
    const analytics = buildProgressAnalytics({
      dates: getProgressDates(period.start, period.endExclusive),
      timeZone: "Asia/Manila",
      measurements: [],
      goal: null,
      targets: [],
      foodLogs: [],
      workouts: [],
    });
    const empty = summarizePeriodReport(period, analytics);
    expect(empty).toMatchObject({
      periodDays: 7,
      end: "2026-11-29",
      nutrition: { calorieAverage: null, proteinAverageG: null, loggedDays: 0 },
      weight: { changeKg: null, days: 0 },
      training: { workouts: 0, workoutsPerWeek: null, externalLoadLbReps: null },
    });

    const bodyweightOnly = summarizePeriodReport(period, {
      ...analytics,
      nutrition: {
        ...analytics.nutrition,
        averages: { ...analytics.nutrition.averages, calories: 0, proteinG: 0 },
        averageDays: { ...analytics.nutrition.averageDays, calories: 1, proteinG: 1 },
        days: analytics.nutrition.days.map((day, index) =>
          index === 0
            ? { ...day, hasLogs: true, hasEstimatedCalories: true, calories: 0, proteinG: 0 }
            : day,
        ),
      },
      workouts: { ...analytics.workouts, completed: 1, sets: 2, frequencyPerWeek: 1 },
    });
    expect(bodyweightOnly).toMatchObject({
      nutrition: {
        calorieAverage: 0,
        proteinAverageG: 0,
        loggedDays: 1,
        estimatedDays: 1,
        calorieDays: 1,
        proteinDays: 1,
      },
      training: { workouts: 1, workoutsPerWeek: 1, externalLoadLbReps: 0 },
    });
  });

  it("uses distinct calendar days for weight averages and summarizes recorded primary muscles", () => {
    const period = getCompletedReportBounds("2026-12-05")[0]!;
    const analytics = buildProgressAnalytics({
      dates: getProgressDates(period.start, period.endExclusive),
      timeZone: "UTC",
      measurements: [],
      goal: null,
      targets: [],
      foodLogs: [],
      workouts: [],
    });
    const report = summarizePeriodReport(period, {
      ...analytics,
      body: {
        ...analytics.body,
        weightHistory: [
          { date: "2026-11-22", valueKg: 100 },
          { date: "2026-11-23", valueKg: 80 },
          { date: "2026-11-23", valueKg: 79 },
          { date: "2026-11-25", valueKg: 81 },
          { date: "2026-11-27", valueKg: 78 },
          { date: "2026-11-29", valueKg: 80 },
        ],
      },
      workouts: {
        ...analytics.workouts,
        muscleTraining: [{
          muscle: "chest",
          sessions: [
            { date: "2026-11-23", workoutId: "first", workoutName: "Lift", sets: 3, volumeLbReps: 0 },
            { date: "2026-11-25", workoutId: "second", workoutName: "Lift", sets: 4, volumeLbReps: 0 },
          ],
        }],
      },
    });
    expect(report.weight).toMatchObject({ days: 4, openingAverageKg: 80, closingAverageKg: 79, changeKg: -1 });
    expect(report.training.muscles).toEqual([{ muscle: "chest", workouts: 2, sets: 7 }]);
  });
});
