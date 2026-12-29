import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const readSource = (name: string) =>
  readFileSync(join(process.cwd(), "src", "features", "workouts", "components", name), "utf8");

describe("training page layout", () => {
  it("keeps session logging first and collapses secondary progress", () => {
    const source = readSource("workout-tracker.tsx");
    const start = source.indexOf("Start a workout");
    const progress = source.indexOf("Progress and workout history");

    expect(start).toBeGreaterThan(-1);
    expect(progress).toBeGreaterThan(start);
    expect(source).toContain("Start a workout, add exercises, and record each set.");
    expect(source).toContain("<details className=\"app-panel mt-6 rounded-xl border border-border bg-card px-4 text-card-foreground\">");
  });

  it("keeps the schedule and routines available behind compact summaries", () => {
    const schedule = readSource("training-schedule.tsx");
    const routines = readSource("routine-builder.tsx");

    expect(schedule).toMatch(/<details[^>]*id="training-schedule"[\s\S]*<summary id="schedule-title"/);
    expect(schedule).toContain('window.location.hash === "#training-schedule"');
    expect(schedule).toContain("function planWorkout(");
    expect(routines).toMatch(/<details[^>]*id="routine-panel"[\s\S]*<summary id="routine-title"/);
    expect(routines).toContain('window.location.hash === "#routine-title"');
    expect(routines).toContain("startWorkoutRoutine(routine.id)");
    expect(routines).toContain("saveWorkoutRoutine({ id: editingId");
  });

  it("locks workout set fields once a save request starts", () => {
    const source = readSource("workout-tracker.tsx");
    const setEditor = source
      .slice(source.indexOf("function SetEditor("), source.indexOf("\nfunction CustomExerciseForm("))
      .replace(/\r\n/g, "\n");

    expect(setEditor).toContain('name="repetitions"\n          disabled={pending || isPending}');
    expect(setEditor).toContain('name="load"\n          disabled={pending || isPending}');
    expect(setEditor).toContain('name="setType"\n          disabled={pending || isPending}');
    expect(setEditor).toContain('type="checkbox"\n            disabled={pending || isPending}');
    expect(setEditor).toContain('name="notes"\n          disabled={pending || isPending}');
  });

  it("explains when progression history could not be loaded", () => {
    const tracker = readSource("workout-tracker.tsx");
    const advice = readSource("progression-advice.tsx");

    expect(tracker).toContain("historyIncomplete={progressionHistoryIncomplete}");
    expect(advice).toContain("getProgressionAdviceMessage");
  });
});
