import { describe, expect, it } from "vitest";

import { collectWorkingSessions, evaluateProgression } from "./progression";
import type { WorkoutWithExercises } from "./types";

const options = { strategy: "double", minimumReps: 8, targetReps: 12, pain: "absent" } as const;
const sessions = (repetitions: number[], loadLb: number | null = 100) =>
  repetitions.map((reps, index) => ({ completedAt: index, sets: [{ reps, loadLb }, { reps, loadLb }] }));

describe("workout progression", () => {
  it.each(["unknown", "present"] as const)("suppresses advice when pain is %s", (pain) => {
    expect(evaluateProgression(sessions([12, 12, 12]), { ...options, pain })).toBe("pain");
  });

  it("requires three comparable sessions and validates repetition targets", () => {
    expect(evaluateProgression(sessions([12, 12]), options)).toBe("insufficient");
    expect(evaluateProgression(sessions([12, 12, 12]), { ...options, minimumReps: 12 })).toBe("insufficient");
    expect(evaluateProgression(sessions([12, 12, 12]), { ...options, targetReps: 99 })).toBe("insufficient");
    const changed = sessions([12, 12, 12]);
    changed[1].sets[1].loadLb = 90;
    expect(evaluateProgression(changed, options)).toBe("insufficient");
    changed[1].sets.pop();
    expect(evaluateProgression(changed, options)).toBe("insufficient");
  });

  it("tests the lowest working-set reps and waits for sustained target performance", () => {
    const mixed = sessions([12, 12, 12]);
    mixed[2].sets[0].reps = 11;
    expect(evaluateProgression(mixed, options)).toBe("hold");
    expect(evaluateProgression(sessions([11, 12, 12]), options)).toBe("hold");
    expect(evaluateProgression(sessions([12, 12, 12]), options)).toBe("consider_load");
  });

  it("holds below the chosen double progression range and allows reps within it", () => {
    expect(evaluateProgression(sessions([4, 5, 6]), options)).toBe("hold");
    expect(evaluateProgression(sessions([8, 9, 10]), options)).toBe("more_reps");
  });

  it("reviews repeated decline and holds through inconsistent sessions", () => {
    expect(evaluateProgression(sessions([12, 11, 10]), options)).toBe("recovery");
    expect(evaluateProgression(sessions([10, 9, 11]), options)).toBe("hold");
  });

  it("supports fixed targets, fixed load, bodyweight and user-managed progression", () => {
    expect(evaluateProgression(sessions([12, 12, 12]), { ...options, strategy: "fixed_reps" })).toBe("hold");
    expect(evaluateProgression(sessions([13, 13, 13]), { ...options, strategy: "fixed_reps" })).toBe("consider_load");
    expect(evaluateProgression(sessions([13, 13, 13]), { ...options, strategy: "fixed_load" })).toBe("hold");
    expect(evaluateProgression(sessions([12, 12, 12], null), options)).toBe("hold");
    expect(evaluateProgression(sessions([12, 12, 12], 0), options)).toBe("insufficient");
    expect(evaluateProgression(sessions([12, 12, 12]), { ...options, strategy: "manual" })).toBe("manual");
  });

  it("groups distinct finished workouts by catalog or custom identity and excludes unfinished or warm-up sets", () => {
    const exercise = {
      exercise_library_id: "same",
      custom_exercise_id: null,
      sets: [
        { repetitions: 12, load_lb: 100, completed: true, set_type: "working" },
        { repetitions: 8, load_lb: 50, completed: true, set_type: "warm_up" },
        { repetitions: 12, load_lb: 120, completed: false, set_type: "working" },
      ],
    };
    const workout = { id: "one", status: "completed", completed_at: "2026-12-01T12:00:00Z", timezone: "Asia/Manila", exercises: [exercise] };
    const custom = { ...workout, id: "two", exercises: [{ ...exercise, exercise_library_id: null, custom_exercise_id: "same" }] };
    const input = [workout, workout, custom, { ...workout, id: "three", status: "in_progress" }] as unknown as WorkoutWithExercises[];
    const result = collectWorkingSessions(input);
    expect(result.size).toBe(2);
    expect(result.get("library:same")).toEqual([{ workoutId: "one", timezone: "Asia/Manila", completedAt: Date.parse(workout.completed_at), sets: [{ reps: 12, loadLb: 100 }] }]);
    expect(result.get("custom:same")).toHaveLength(1);
  });
});
