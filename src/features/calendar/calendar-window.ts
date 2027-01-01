import { addCalendarDays, addCalendarMonths, isValidLocalDate } from "@/lib/dates/local-date";

export type CalendarView = "week" | "month";
export type CalendarActivityKind = "food" | "meal_plan" | "workout" | "measurement" | "schedule";

const firstCalendarDate = "1900-01-01";
const lastCalendarDate = "2100-12-31";

export type CalendarActivity = {
  date: string;
  kind: CalendarActivityKind;
  label: string;
};

export function getCalendarWindow(requestedDate: string | undefined, today: string, view: CalendarView) {
  const selected = requestedDate && requestedDate >= firstCalendarDate && requestedDate <= lastCalendarDate &&
    isValidLocalDate(requestedDate) ? requestedDate : today;
  const reference = view === "month" ? `${selected.slice(0, 7)}-01` : selected;
  const offset = (new Date(`${reference}T00:00:00Z`).getUTCDay() + 6) % 7;
  const start = view === "month" ? reference : addCalendarDays(reference, -offset);
  const end = view === "month" ? addCalendarMonths(start, 1) : addCalendarDays(start, 7);
  const dates: string[] = [];
  for (let day = start; day < end; day = addCalendarDays(day, 1)) dates.push(day);
  const previous = view === "month" ? addCalendarMonths(selected, -1) : addCalendarDays(selected, -7);
  const next = view === "month" ? addCalendarMonths(selected, 1) : addCalendarDays(selected, 7);

  return {
    selected, start, end, dates,
    leadingDays: view === "month" ? offset : 0,
    previous: previous >= firstCalendarDate && previous <= lastCalendarDate ? previous : null,
    next: next >= firstCalendarDate && next <= lastCalendarDate ? next : null,
  };
}

export function groupCalendarActivity(activity: readonly CalendarActivity[]) {
  const days = new Map<string, CalendarActivity[]>();
  for (const entry of activity) {
    const day = days.get(entry.date);
    if (day) day.push(entry);
    else days.set(entry.date, [entry]);
  }
  return days;
}

export function getTrainingCalendarHref(selected: string, today: string) {
  const selectedWeek = getCalendarWindow(selected, today, "week").start;
  const currentWeek = getCalendarWindow(today, today, "week").start;
  const offset = (Date.parse(`${selectedWeek}T00:00:00Z`) - Date.parse(`${currentWeek}T00:00:00Z`)) / 604_800_000;
  const week = offset >= -52 && offset <= 53 && offset !== 0 ? `?scheduleWeek=${offset}` : "";
  return `/workouts${week}#training-schedule`;
}
