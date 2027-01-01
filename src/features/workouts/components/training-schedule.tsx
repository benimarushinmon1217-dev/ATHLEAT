"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";

import { summarizeWorkoutSchedule } from "@/domain/workouts/schedule";
import { addCalendarDays } from "@/lib/dates/local-date";
import { changeWorkoutSchedule, createWorkoutSchedule, startScheduledWorkout } from "../schedule-actions";
import type { WorkoutScheduleEntry } from "../schedule-data";
import type { WorkoutRoutine } from "../routine-data";

const field = "min-h-11 min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-foreground";
const action = "inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-accent disabled:opacity-50";

const statusText = {
  planned: "Planned",
  started: "In progress",
  completed: "Completed",
  skipped: "Skipped",
  missed: "Missed",
  rest: "Rest day",
};
type ScheduleFeedback = { message: string; role: "status" | "alert" };

export function SchedulePlanForm({
  pending,
  routines,
  today,
  defaultDate,
  maxDate,
  onSubmit,
}: {
  pending: boolean;
  routines: Pick<WorkoutRoutine, "id" | "name">[];
  today: string;
  defaultDate: string;
  maxDate: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={onSubmit}>
      <fieldset
        aria-label="Add workouts to your schedule"
        disabled={pending}
        className="grid min-w-0 items-end gap-2 border-0 p-0 sm:grid-cols-2 lg:grid-cols-4"
      >
        <label className="grid gap-1 text-sm text-muted-foreground">
          Routine or rest day
          <select name="routine" required defaultValue="" className={field}>
            <option value="">Choose a plan</option>
            <option value="rest">Rest day</option>
            {routines.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm text-muted-foreground">
          First date
          <input name="date" type="date" required min={today} max={maxDate} defaultValue={defaultDate} className={field} />
        </label>
        <label className="grid gap-1 text-sm text-muted-foreground">
          Weeks on the same weekday
          <input name="weeks" type="number" required min={1} max={12} defaultValue={1} className={field} />
        </label>
        <button type="submit" className={action}>Add to schedule</button>
      </fieldset>
    </form>
  );
}

function dayLabel(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(`${date}T00:00:00Z`));
}

export function TrainingSchedule({
  available, entries, routines, today, weekStart, weekOffset, period, hasActiveWorkout,
}: {
  available: boolean;
  entries: WorkoutScheduleEntry[];
  routines: Pick<WorkoutRoutine, "id" | "name">[];
  today: string;
  weekStart: string;
  weekOffset: number;
  period: string;
  hasActiveWorkout: boolean;
}) {
  const router = useRouter();
  const scheduleRef = useRef<HTMLDetailsElement>(null);
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<ScheduleFeedback | null>(null);
  const [moveId, setMoveId] = useState<string>();
  const summary = summarizeWorkoutSchedule(entries);
  const byDate = new Map(entries.map((entry) => [entry.local_date, entry]));
  const days = Array.from({ length: 7 }, (_, index) => addCalendarDays(weekStart, index));
  const defaultDate = weekStart > today ? weekStart : today;
  const maxDate = addCalendarDays(today, 365);

  useEffect(() => {
    function openScheduleFromHash() {
      if (window.location.hash === "#training-schedule" && scheduleRef.current) {
        scheduleRef.current.open = true;
      }
    }

    openScheduleFromHash();
    window.addEventListener("hashchange", openScheduleFromHash);
    return () => window.removeEventListener("hashchange", openScheduleFromHash);
  }, []);

  function run(task: () => Promise<{ error?: string }>, success: string, targetEntryId?: string) {
    startTransition(async () => {
      setFeedback(null);
      try {
        const result = await task();
        if (result.error) {
          setFeedback({ message: result.error, role: "alert" });
          return;
        }
        if (targetEntryId && targetEntryId === moveId) setMoveId(undefined);
        setFeedback({ message: success, role: "status" });
        router.refresh();
      } catch {
        setFeedback({
          message: "Training is temporarily unavailable. Check your connection and try again.",
          role: "alert",
        });
      }
    });
  }

  function planWorkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const choice = fields.get("routine");
    run(() => createWorkoutSchedule({
      kind: choice === "rest" ? "rest" : "workout",
      routineId: choice,
      localDate: fields.get("date"),
      weeks: Number(fields.get("weeks")),
    }), "Training plan saved.");
  }

  if (!available) {
    return <p id="training-schedule" role="alert" className="mx-auto my-5 max-w-6xl rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">The training schedule is temporarily unavailable.</p>;
  }

  return (
    <details ref={scheduleRef} id="training-schedule" aria-labelledby="schedule-title" className="mx-auto my-5 max-w-6xl rounded-2xl border border-border bg-card p-4 sm:p-6">
      <summary id="schedule-title" className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-2 font-semibold text-foreground">
        <span>Training schedule</span>
        <span className="text-sm font-normal text-muted-foreground">
          {summary.workouts ? `${summary.completed} of ${summary.workouts} complete` : "Plan your week"}
        </span>
      </summary>
      <div className="mt-4 space-y-4">
        <nav aria-label="Training schedule weeks" className="flex flex-wrap gap-2">
          {weekOffset > -52 && <Link className={action} href={`/workouts?period=${period}&scheduleWeek=${weekOffset - 1}#training-schedule`}>Previous week</Link>}
          {weekOffset !== 0 && <Link className={action} href={`/workouts?period=${period}#training-schedule`}>This week</Link>}
          {weekOffset < 53 && <Link className={action} href={`/workouts?period=${period}&scheduleWeek=${weekOffset + 1}#training-schedule`}>Next week</Link>}
        </nav>
      {feedback && <p role={feedback.role} className="text-sm text-muted-foreground">{feedback.message}</p>}
      <ul className="divide-y divide-border">
        {days.map((date) => {
          const entry = byDate.get(date);
          const canEdit = entry && !entry.workout_id;
          return (
            <li key={date} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-32">
                <time dateTime={date} aria-current={date === today ? "date" : undefined} className="text-sm font-medium text-foreground">{dayLabel(date)}</time>
                <p className="text-sm text-muted-foreground">
                  {entry?.routine_name ? `${entry.routine_name} · ` : ""}{entry ? statusText[entry.status] : "No plan"}
                </p>
              </div>
              {entry?.status === "started" && <a href="#active-workout-heading" className={action}>Resume workout</a>}
              {canEdit && (
                <div className="flex flex-wrap gap-2">
                  {entry.kind === "workout" && entry.status !== "skipped" && entry.routine_id && date <= today && (
                    <button type="button" className={action} disabled={pending || hasActiveWorkout} onClick={() => run(() => startScheduledWorkout(entry.id), "Workout started.", entry.id)}>Start</button>
                  )}
                  {entry.kind === "workout" && (
                    <button type="button" className={action} disabled={pending} onClick={() => run(() => changeWorkoutSchedule({
                      id: entry.id, change: entry.status === "skipped" ? "restore" : "skip",
                    }), entry.status === "skipped" ? "Workout restored." : "Workout skipped.", entry.id)}>{entry.status === "skipped" ? "Restore" : "Skip"}</button>
                  )}
                  {entry.status !== "skipped" && <button type="button" className={action} disabled={pending} onClick={() => setMoveId(entry.id)}>Reschedule</button>}
                  <button type="button" className={action} disabled={pending} onClick={() => {
                    if (window.confirm("Remove this plan from your schedule?")) run(() => changeWorkoutSchedule({
                      id: entry.id,
                      change: "remove",
                      previousLocalDate: entry.local_date,
                      previousKind: entry.kind,
                      previousSkipped: entry.status === "skipped",
                    }), "Plan removed.", entry.id);
                  }}>Remove</button>
                </div>
              )}
              {entry && moveId === entry.id && (
                <form className="flex w-full flex-wrap items-end gap-2" onSubmit={(event) => {
                  event.preventDefault();
                  const localDate = new FormData(event.currentTarget).get("date");
                  run(() => changeWorkoutSchedule({
                    id: entry.id,
                    change: "move",
                    localDate,
                    previousLocalDate: entry.local_date,
                  }), "Plan rescheduled.", entry.id);
                }}>
                  <label className="grid gap-1 text-sm text-muted-foreground">
                    New date
                    <input name="date" disabled={pending} type="date" required min={today} max={maxDate} defaultValue={date < today ? today : date} className={field} />
                  </label>
                  <button disabled={pending} className={action}>Save date</button>
                  <button type="button" className={action} disabled={pending} onClick={() => setMoveId(undefined)}>Cancel</button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
      <SchedulePlanForm
        pending={pending}
        routines={routines}
        today={today}
        defaultDate={defaultDate}
        maxDate={maxDate}
        onSubmit={planWorkout}
      />
      </div>
    </details>
  );
}
