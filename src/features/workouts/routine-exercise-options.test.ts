import { describe, expect, it } from "vitest";

import { filterRoutineExerciseOptions, type RoutineExerciseOption } from "./routine-exercise-options";

const options: RoutineExerciseOption[] = [
  { id: "shared", name: "Barbell Bench Press", source: "library", category: "strength", equipment: "barbell" },
  { id: "shared", name: "Bench Press Variation", source: "custom", category: "strength", equipment: "dumbbell" },
  { id: "run", name: "Treadmill Run", source: "library", category: "cardio", equipment: "machine" },
  { id: "mobility", name: "Shoulder Mobility", source: "custom", category: "mobility", equipment: "bodyweight" },
];

describe("filterRoutineExerciseOptions", () => {
  it("matches trimmed, case-insensitive search terms", () => {
    expect(filterRoutineExerciseOptions(options, [], {
      search: "  BENCH  ", category: "", equipment: "",
    }).map(({ id, source }) => `${source}:${id}`)).toEqual([
      "library:shared",
      "custom:shared",
    ]);
  });

  it("combines category and equipment filters", () => {
    expect(filterRoutineExerciseOptions(options, [], {
      search: "", category: "strength", equipment: "barbell",
    })).toEqual([options[0]]);
  });

  it("removes only the already-selected source and exercise pair", () => {
    expect(filterRoutineExerciseOptions(options, [{ source: "library", exerciseId: "shared" }], {
      search: "bench", category: "", equipment: "",
    })).toEqual([options[1]]);
  });

  it("returns all options when no filters or selections are supplied", () => {
    expect(filterRoutineExerciseOptions(options, [], {
      search: "", category: "", equipment: "",
    })).toEqual(options);
  });
});
