import type { ProgressAnalytics } from "@/domain/progress/analytics";
import { addCalendarDays, addCalendarMonths } from "@/lib/dates/local-date";

export type ReportBounds = {
  kind: "week" | "month";
  start: string;
  endExclusive: string;
};

export function getCompletedReportBounds(today: string): ReportBounds[] {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const weekStart = addCalendarDays(today, -((weekday + 6) % 7));
  const monthStart = `${today.slice(0, 7)}-01`;
  return [
    { kind: "week", start: addCalendarDays(weekStart, -7), endExclusive: weekStart },
    { kind: "month", start: addCalendarMonths(monthStart, -1), endExclusive: monthStart },
  ];
}

export function summarizePeriodReport(period: ReportBounds, analytics: ProgressAnalytics) {
  const { nutrition, body, workouts, goal } = analytics;
  const periodDays = nutrition.days.length;
  const loggedDays = nutrition.days.filter((day) => day.hasLogs).length;
  const estimatedDays = nutrition.days.filter((day) => day.hasEstimatedCalories).length;
  const dailyWeights = new Map(body.weightHistory.flatMap(({ date, valueKg }) =>
    date >= period.start && date < period.endExclusive && Number.isFinite(valueKg) && valueKg > 0
      ? [[date, valueKg] as const]
      : [],
  ));
  const sampleLength = period.kind === "week" ? 3 : 7;
  const openingEnd = addCalendarDays(period.start, sampleLength);
  const closingStart = addCalendarDays(period.endExclusive, -sampleLength);
  const average = (weights: number[]) =>
    weights.length >= 2 ? weights.reduce((sum, weight) => sum + weight, 0) / weights.length : null;
  const opening = average([...dailyWeights].flatMap(([date, weight]) => date < openingEnd ? [weight] : []));
  const closing = average([...dailyWeights].flatMap(([date, weight]) => date >= closingStart ? [weight] : []));
  const trainingDays = workouts.daily.filter((day) => day.count > 0).length;

  return {
    ...period,
    periodDays,
    end: addCalendarDays(period.endExclusive, -1),
    nutrition: {
      calorieAverage: nutrition.averages.calories,
      proteinAverageG: nutrition.averages.proteinG,
      loggedDays,
      estimatedDays,
      calorieDays: nutrition.averageDays.calories,
      proteinDays: nutrition.averageDays.proteinG,
    },
    weight: {
      days: dailyWeights.size,
      openingAverageKg: opening,
      closingAverageKg: closing,
      changeKg: opening !== null && closing !== null ? closing - opening : null,
      sampleLength,
    },
    training: {
      days: trainingDays,
      workouts: workouts.completed,
      workoutsPerWeek: workouts.completed > 0 ? workouts.frequencyPerWeek : null,
      externalLoadLbReps: workouts.sets > 0 ? workouts.volumeLbReps : null,
      bestLoads: workouts.personalRecords.slice(0, 5),
      muscles: workouts.muscleTraining
        .map(({ muscle, sessions }) => ({
          muscle,
          workouts: sessions.length,
          sets: sessions.reduce((sum, session) => sum + session.sets, 0),
        }))
        .sort((left, right) => right.sets - left.sets || left.muscle.localeCompare(right.muscle)),
    },
    goal: goal.goalType === null ? null : goal,
  };
}
