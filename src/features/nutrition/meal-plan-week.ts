import { addCalendarDays } from "@/lib/dates/local-date";

export const firstMealPlanDate = "0001-01-01";

export function getMealPlanWeekStart(date: string) {
  const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return addCalendarDays(date, -((weekday + 6) % 7));
}

export function getMealPlanWeek(date: string) {
  const start = getMealPlanWeekStart(date);
  return Array.from({ length: 7 }, (_, offset) => addCalendarDays(start, offset));
}

export function getCopyWeekLimits(today: string, selectedDate: string) {
  const currentWeek = getMealPlanWeekStart(today);
  const earliest = today === currentWeek ? today : addCalendarDays(currentWeek, 7);
  const latest = addCalendarDays(getMealPlanWeekStart(addCalendarDays(today, 359)), 6);
  const forward = addCalendarDays(getMealPlanWeekStart(selectedDate), 7);
  const suggested = forward >= earliest && forward <= latest ? forward : earliest;
  return { earliest, latest, suggested };
}
