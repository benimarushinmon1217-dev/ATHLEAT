import {
  addCalendarDays,
  getStartOfLocalDateUtc,
  isValidLocalDate,
} from "@/lib/dates/local-date";

export type WorkoutPeriod = "week" | "month";

export function getWorkoutPeriodBounds(
  localDate: string,
  timeZone: string,
  period: WorkoutPeriod,
) {
  if (!isValidLocalDate(localDate)) {
    throw new RangeError("A valid local date is required.");
  }
  const [year, month] = localDate.split("-");
  const startDate =
    period === "week"
      ? addCalendarDays(
          localDate,
          -((new Date(`${localDate}T00:00:00.000Z`).getUTCDay() + 6) % 7),
        )
      : `${year}-${month}-01`;
  const nextDate = addCalendarDays(localDate, 1);
  const start = getStartOfLocalDateUtc(startDate, timeZone);
  const end = getStartOfLocalDateUtc(nextDate, timeZone);
  return { start, end, startDate, endDate: nextDate };
}
