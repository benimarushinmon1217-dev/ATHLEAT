import { addCalendarDays, isValidLocalDate } from "@/lib/dates/local-date";

export type WorkoutScheduleStatus = "planned" | "started" | "completed" | "skipped" | "missed" | "rest";

export function getWorkoutScheduleStatus(
  entry: { kind: "workout" | "rest"; skipped: boolean; local_date: string },
  today: string,
  workoutStatus?: "in_progress" | "completed",
): WorkoutScheduleStatus {
  if (entry.kind === "rest") return "rest";
  if (workoutStatus === "completed") return "completed";
  if (workoutStatus === "in_progress") return "started";
  if (entry.skipped) return "skipped";
  return entry.local_date < today ? "missed" : "planned";
}

export function getWeeklyScheduleDates(firstDate: string, count: number) {
  if (!isValidLocalDate(firstDate) || !Number.isInteger(count) || count < 1 || count > 12) return [];
  const dates = Array.from({ length: count }, (_, index) => addCalendarDays(firstDate, index * 7));
  return dates.every(isValidLocalDate) ? dates : [];
}

export function summarizeWorkoutSchedule(entries: readonly { status: WorkoutScheduleStatus }[]) {
  return entries.reduce((summary, { status }) => {
    if (status !== "rest") summary.workouts += 1;
    if (status === "completed") summary.completed += 1;
    if (status === "skipped") summary.skipped += 1;
    if (status === "missed") summary.missed += 1;
    return summary;
  }, { workouts: 0, completed: 0, skipped: 0, missed: 0 });
}
