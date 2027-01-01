import { describe, expect, it } from "vitest";

import {
  createCustomExerciseSchema,
  saveWorkoutSetSchema,
  startWorkoutSchema,
} from "@/features/workouts/schemas";

describe("workout validation", () => {
  it("requires a non-empty bounded workout name", () => {
    expect(startWorkoutSchema.safeParse({ name: "  " }).success).toBe(false);
    expect(startWorkoutSchema.safeParse({ name: "Upper body" }).success).toBe(
      true,
    );
  });

  it("validates custom exercise metadata against supported categories", () => {
    expect(
      createCustomExerciseSchema.safeParse({
        name: "Band press",
        primaryMuscle: "chest",
        equipment: "resistance_band",
        category: "strength",
        defaultMeasurementType: "reps_load",
      }).success,
    ).toBe(true);
    expect(
      createCustomExerciseSchema.safeParse({
        name: "Unsafe claim",
        primaryMuscle: "injury_recovery",
        equipment: "machine",
        category: "rehabilitation",
        defaultMeasurementType: "reps_load",
      }).success,
    ).toBe(false);
  });

  it("requires valid repetitions, nonnegative load, set type, and units", () => {
    expect(
      saveWorkoutSetSchema.safeParse({
        id: "00000000-0000-4000-8000-000000000001",
        updatedAt: "2026-12-05T06:00:00.012345+00:00",
        repetitions: "8",
        load: "0",
        unit: "kg",
        setType: "working",
      }).success,
    ).toBe(true);
    expect(
      saveWorkoutSetSchema.safeParse({
        id: "00000000-0000-4000-8000-000000000001",
        updatedAt: "2026-12-05T06:00:00.012345+00:00",
        repetitions: "0",
        load: "-10",
        unit: "stone",
        setType: "working",
      }).success,
    ).toBe(false);
  });

  it("accepts an empty load as a bodyweight set and rejects invalid numeric inputs", () => {
    const base = {
      id: "00000000-0000-4000-8000-000000000001",
      updatedAt: "2026-12-05T06:00:00.012345+00:00",
      repetitions: "8",
      unit: "lb",
      setType: "working",
      notes: "",
      completed: true,
    };
    expect(saveWorkoutSetSchema.parse({ ...base, load: "" }).load).toBeNull();
    for (const load of ["NaN", "Infinity", "-Infinity", "not-a-number"]) {
      expect(saveWorkoutSetSchema.safeParse({ ...base, load }).success).toBe(
        false,
      );
    }
  });
});
