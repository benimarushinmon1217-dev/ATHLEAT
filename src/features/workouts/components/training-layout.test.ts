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
    expect(schedule).toContain('<p id="training-schedule" role="alert"');
    expect(schedule).toContain("The training schedule is temporarily unavailable.");
    expect(routines).toMatch(/<details[^>]*id="routine-panel"[\s\S]*<summary id="routine-title"/);
    expect(routines).toContain('window.location.hash === "#routine-title"');
    expect(routines).toContain("startWorkoutRoutine(routine.id)");
    expect(routines).toContain("saveWorkoutRoutine({");
    expect(routines).toContain('if (hasUnsavedChanges && !window.confirm("Discard unsaved routine changes?")) return;');
    expect(routines).toContain('if (window.confirm("Clear this routine draft?")) reset();');
    expect(routines).toContain('unit: "lb"');
    expect(routines).toContain('<p id="routine-title" role="alert"');
    expect(routines).toContain("Saved routines are unavailable. Try again later.");
  });

  it("locks workout set fields once a save request starts", () => {
    const source = readSource("workout-tracker.tsx");
    const setEditor = source
      .slice(source.indexOf("function SetEditor("), source.indexOf("\nfunction CustomExerciseForm("))
      .replace(/\r\n/g, "\n");

    expect(setEditor).toContain('name="repetitions"\n          disabled={pending || isPending || readOnly}');
    expect(setEditor).toContain('name="load"\n          disabled={pending || isPending || readOnly}');
    expect(setEditor).toContain('name="setType"\n          disabled={pending || isPending || readOnly}');
    expect(setEditor).toContain('type="checkbox"\n            disabled={pending || isPending}');
    expect(setEditor).toContain('name="notes"\n          disabled={pending || isPending || readOnly}');
  });

  it("blocks workout completion and structural changes while a set mutation is pending", () => {
    const source = readSource("workout-tracker.tsx").replace(/\r\n/g, "\n");
    const activeWorkout = source.slice(
      source.indexOf("function ActiveWorkout("),
      source.indexOf("function SetEditor("),
    );
    const setEditor = source.slice(
      source.indexOf("function SetEditor("),
      source.indexOf("function CustomExerciseForm("),
    );

    expect(activeWorkout).toContain("const workoutMutationPending = pending || reordering || pendingSetMutations > 0;");
    expect(activeWorkout).toContain('disabled={workoutMutationPending}\n            onClick={() => {\n              if (window.confirm("Finish and save this workout?"))');
    expect(activeWorkout).toContain('disabled={workoutMutationPending}\n            onClick={() => {\n              if (window.confirm("Discard this unfinished workout and its sets?"))');
    expect(activeWorkout).toContain("pending={workoutMutationPending}");
    expect(setEditor).toContain("onMutationPendingChange?.(true);");
    expect(setEditor).toContain("onMutationPendingChange?.(false);");
  });

  it("keeps completed-workout history read-only", () => {
    const source = readSource("workout-tracker.tsx").replace(/\r\n/g, "\n");
    const historyCard = source.slice(
      source.indexOf("function WorkoutHistoryCard("),
      source.indexOf("function MetricCard("),
    );
    const setEditor = source.slice(
      source.indexOf("function SetEditor("),
      source.indexOf("\nfunction CustomExerciseForm("),
    );

    expect(historyCard).toContain("Review recorded sets");
    expect(historyCard).toContain("readOnly={true}");
    expect(setEditor).toContain("if (readOnly) return;");
    expect(setEditor).toContain("{!readOnly && <button");
    expect(setEditor).toContain("{completed ? \"Completed\" : \"Not completed\"}");
  });

  it("announces failed workout set saves as alerts", () => {
    const source = readSource("workout-tracker.tsx").replace(/\r\n/g, "\n");
    const setEditor = source.slice(
      source.indexOf("function SetEditor("),
      source.indexOf("\nfunction CustomExerciseForm("),
    );

    expect(setEditor).toContain('<p role="alert" className="col-span-2 text-xs font-medium text-destructive sm:col-span-4">');
    expect(setEditor).toContain('onFeedback("");');
    expect(setEditor).toContain("if (!result.ok) {\n        report(result.error);\n        return;\n      }");
    expect(setEditor).toContain('report("The request could not be confirmed. Check your connection and try again.")');
  });

  it("announces routine and schedule action failures as alerts but keeps successes polite", () => {
    const schedule = readSource("training-schedule.tsx").replace(/\r\n/g, "\n");
    const routines = readSource("routine-builder.tsx").replace(/\r\n/g, "\n");

    expect(schedule).toContain('setFeedback({ message: result.error, role: "alert" });');
    expect(schedule).toContain('setFeedback({ message: success, role: "status" });');
    expect(schedule).toContain('message: "Training is temporarily unavailable. Check your connection and try again.",\n          role: "alert",');
    expect(schedule).toContain('role={feedback.role} className="text-sm text-muted-foreground">{feedback.message}</p>');
    expect(routines).toContain('setFeedback({ message: result.error, role: "alert" });');
    expect(routines).toContain('setFeedback({ message, role: "status" });');
    expect(routines).toContain('message: "Training is temporarily unavailable. Check your connection and try again.",\n          role: "alert",');
    expect(routines).toContain('setFeedback({ message: "Some exercises in this template are unavailable.", role: "alert" });');
    expect(routines).toContain('role={feedback.role} className="text-sm text-muted-foreground">{feedback.message}</p>');
  });

  it("announces workout action failures as alerts and keeps successes polite", () => {
    const source = readSource("workout-tracker.tsx").replace(/\r\n/g, "\n");

    expect(source).toContain('reportFeedback(result.error, "alert");');
    expect(source).toContain('reportFeedback(successMessage);');
    expect(source).toContain('reportFeedback("Training units saved.");');
    expect(source).toContain('(message) => onFeedback(message, "alert")');
    expect(source).toContain('onFeedback(result.error, "alert");');
    expect(source).toContain('role={feedback.role}');
    expect(source).toContain("{feedback.message}");
  });

  it("locks custom exercise fields while creation is pending", () => {
    const source = readSource("workout-tracker.tsx").replace(/\r\n/g, "\n");
    const customExercise = source.slice(source.indexOf("function CustomExerciseForm("), source.indexOf("\nfunction RestTimer("));

    expect(customExercise).toContain('name="name"\n          disabled={pending || isPending}');
    expect(customExercise).toContain('name="primaryMuscle" disabled={pending || isPending}');
    expect(customExercise).toContain('<fieldset disabled={pending || isPending} className="sm:col-span-2">');
    expect(customExercise).toContain('name="equipment" disabled={pending || isPending}');
    expect(customExercise).toContain('name="category" disabled={pending || isPending}');
    expect(customExercise).toContain('name="defaultMeasurementType"\n          disabled={pending || isPending}');
    expect(customExercise).toContain('name="description"\n          disabled={pending || isPending}');
    expect(customExercise).toContain('value={customInstructions}\n          disabled={pending || isPending}');
    expect(customExercise).toMatch(/if \(!result\.ok\) \{\s*onFeedback\(result\.error, "alert"\);\s*return;\s*\}\s*onFeedback\("Custom exercise created\."\);\s*form\.reset\(\);\s*setCustomInstructions\(""\);/);
  });

  it("locks reschedule controls while the move request is pending", () => {
    const source = readSource("training-schedule.tsx").replace(/\r\n/g, "\n");
    const start = source.indexOf("{entry && moveId === entry.id && (");
    const end = source.indexOf("</form>", start);
    const rescheduleForm = source.slice(start, end);

    expect(rescheduleForm).toContain('<input name="date" disabled={pending} type="date"');
    expect(rescheduleForm).toContain('<button type="button" className={action} disabled={pending} onClick={() => setMoveId(undefined)}>Cancel</button>');
  });

  it("closes an open reschedule form only after its matching schedule entry changes", () => {
    const source = readSource("training-schedule.tsx").replace(/\r\n/g, "\n");
    const rowStart = source.indexOf("{canEdit && (");
    const rowEnd = source.indexOf("{entry && moveId === entry.id && (", rowStart);
    const rowActions = source.slice(rowStart, rowEnd);
    const moveStart = rowEnd;
    const moveEnd = source.indexOf("</form>", moveStart);
    const moveForm = source.slice(moveStart, moveEnd);
    const runStart = source.indexOf("function run(");
    const runEnd = source.indexOf("\n  function planWorkout(", runStart);
    const run = source.slice(runStart, runEnd);
    const planStart = runEnd;
    const planEnd = source.indexOf("\n  if (!available)", planStart);
    const planWorkout = source.slice(planStart, planEnd);

    expect(run).toContain("targetEntryId?: string");
    expect(run).toContain("if (targetEntryId && targetEntryId === moveId) setMoveId(undefined);");
    expect(rowActions).toContain('run(() => startScheduledWorkout(entry.id), "Workout started.", entry.id)');
    expect(rowActions).toContain('entry.status === "skipped" ? "Workout restored." : "Workout skipped.", entry.id)');
    expect(rowActions).toContain('"Plan removed.", entry.id');
    expect(moveForm).toContain('"Plan rescheduled.", entry.id');
    expect(planWorkout).toContain('}), "Training plan saved.");');
    expect(planWorkout).not.toContain('"Training plan saved.", entry.id');
  });

  it("explains when progression history could not be loaded", () => {
    const tracker = readSource("workout-tracker.tsx");
    const advice = readSource("progression-advice.tsx");

    expect(tracker).toContain("historyIncomplete={progressionHistoryIncomplete}");
    expect(advice).toContain("getProgressionAdviceMessage");
  });
});
