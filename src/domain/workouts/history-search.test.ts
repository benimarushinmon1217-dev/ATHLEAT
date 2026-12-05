import { describe, expect, it } from "vitest";

import { filterWorkoutHistory } from "./history-search";
import type { WorkoutWithExercises } from "./types";

const history = [
  { id: "1", name: "Upper strength", exercises: [{ exercise_name_snapshot: "Lat pull-down" }] },
  { id: "2", name: "Séance du bas", exercises: [{ exercise_name_snapshot: "Goblet Squat" }] },
] as WorkoutWithExercises[];

describe("workout history search", () => {
  it("matches the workout title and recorded exercise name together", () => {
    expect(filterWorkoutHistory(history, " upper lat pull down ")).toEqual([history[0]]);
  });

  it("supports accessible partial matching without changing order", () => {
    expect(filterWorkoutHistory(history, "s")).toEqual(history);
    expect(filterWorkoutHistory(history, "gob squ")).toEqual([history[1]]);
    expect(filterWorkoutHistory(history, "seance")).toEqual([history[1]]);
  });

  it("handles missing matches and empty searches", () => {
    expect(filterWorkoutHistory(history, "bike")).toEqual([]);
    expect(filterWorkoutHistory(history, " - ")).toBe(history);
  });
});
