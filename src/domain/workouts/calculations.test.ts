import { describe, expect, it } from "vitest";

import {
  calculateCompletedSetMetrics,
  getExerciseProgress,
  getLoadInPounds,
  getLoadInUnit,
  getPreviousExerciseSets,
  getVolumeInUnit,
  getPausedRestMilliseconds,
  getResumedRestEndTimestamp,
  getRestEndTimestamp,
  getRestSecondsRemaining,
  getWorkoutDurationSeconds,
  summarizeWorkouts,
} from "@/domain/workouts/calculations";
import type {
  WorkoutSetRecord,
  WorkoutWithExercises,
} from "@/domain/workouts/types";
import { getWorkoutWeightUnit } from "@/domain/workouts/types";

const set = (
  id: string,
  overrides: Partial<WorkoutSetRecord> = {},
): WorkoutSetRecord => ({
  id,
  user_id: "user-1",
  workout_exercise_id: "exercise-1",
  set_number: 1,
  repetitions: 10,
  load_lb: 100,
  set_type: "working",
  completed: true,
  notes: "",
  created_at: "2026-11-06T09:00:00.000Z",
  updated_at: "2026-11-06T09:00:00.000Z",
  ...overrides,
});

const workout = (
  overrides: Partial<WorkoutWithExercises> = {},
): WorkoutWithExercises => ({
  id: "workout-1",
  user_id: "user-1",
  name: "Strength",
  notes: "",
  status: "completed",
  started_at: "2026-11-06T09:00:00.000Z",
  completed_at: "2026-11-06T10:00:00.000Z",
  timezone: "Asia/Manila",
  created_at: "2026-11-06T09:00:00.000Z",
  updated_at: "2026-11-06T10:00:00.000Z",
  exercises: [
    {
      id: "exercise-1",
      user_id: "user-1",
      workout_id: "workout-1",
      exercise_library_id: "bench",
      custom_exercise_id: null,
      exercise_name_snapshot: "Bench press",
      primary_muscle_snapshot: "chest",
      default_measurement_type_snapshot: "reps_load",
      position: 0,
      created_at: "2026-11-06T09:00:00.000Z",
      sets: [set("set-1"), set("set-2", { set_number: 2, load_lb: null })],
    },
  ],
  ...overrides,
});

describe("workout calculations", () => {
  it("recalls only completed sets from the latest eligible session for each exercise identity", () => {
    const latest = workout({
      id: "latest",
      completed_at: "2026-11-08T10:00:00.000Z",
    });
    latest.exercises[0].sets = [
      set("bodyweight", { set_number: 2, load_lb: null }),
      set("incomplete", { set_number: 3, completed: false }),
      set("loaded", { set_number: 1, load_lb: 120 }),
    ];

    const otherExercise = workout({
      id: "same-name",
      completed_at: "2026-11-09T10:00:00.000Z",
    });
    otherExercise.exercises[0].exercise_library_id = null;
    otherExercise.exercises[0].custom_exercise_id = "bench";

    const previous = getPreviousExerciseSets(
      [
        latest,
        workout(),
        otherExercise,
        workout({ id: "future", completed_at: "2026-11-11T10:00:00.000Z" }),
        workout({ id: "active", status: "in_progress", completed_at: null }),
      ],
      "2026-11-10T09:00:00.000Z",
    );

    expect(previous.get("library:bench")).toMatchObject({
      workoutId: "latest",
      sets: [{ id: "loaded", load_lb: 120 }, { id: "bodyweight", load_lb: null }],
    });
    expect(previous.get("custom:bench")?.workoutId).toBe("same-name");
  });

  it("maps persisted measurement preferences to the Training default display unit", () => {
    expect(getWorkoutWeightUnit("metric")).toBe("kg");
    expect(getWorkoutWeightUnit("imperial")).toBe("lb");
  });

  it("calculates strength volume only from completed external-load sets", () => {
    expect(
      calculateCompletedSetMetrics([
        set("one"),
        set("two", { load_lb: null, repetitions: 12 }),
        set("three", { completed: false, repetitions: 20 }),
      ]),
    ).toEqual({
      completedSets: 2,
      repetitions: 22,
      externalLoadVolumeLb: 1000,
      bodyweightSets: 1,
    });
  });

  it("excludes unfinished sessions from all completed-workout totals", () => {
    expect(
      summarizeWorkouts([
        workout(),
        workout({ id: "active", status: "in_progress", completed_at: null }),
      ]),
    ).toEqual({
      workoutsCompleted: 1,
      completedSets: 2,
      repetitions: 20,
      externalLoadVolumeLb: 1000,
      bodyweightSets: 1,
      durationSeconds: 3600,
    });
  });

  it("calculates duration from stored timestamps", () => {
    expect(
      getWorkoutDurationSeconds(
        "2026-11-06T09:00:00.000Z",
        "2026-11-06T10:12:34.000Z",
      ),
    ).toBe(4354);
    expect(
      getWorkoutDurationSeconds("2026-11-06T09:00:00.000Z", null),
    ).toBeNull();
  });

  it("converts metric input to canonical pounds and respects imperial input", () => {
    expect(getLoadInPounds(100, "lb")).toBe(100);
    expect(getLoadInPounds(100, "kg")).toBe(220.462);
    expect(getLoadInUnit(100, "kg")).toBeCloseTo(45.359237, 6);
    expect(getLoadInUnit(100, "lb")).toBe(100);
  });

  it("calculates volume and personal records directly from canonical pounds", () => {
    const history = workout();
    const metrics = calculateCompletedSetMetrics(history.exercises[0]!.sets);
    expect(metrics.externalLoadVolumeLb).toBe(1000);
    expect(getVolumeInUnit(metrics.externalLoadVolumeLb, "lb")).toBe(1000);
    expect(getVolumeInUnit(metrics.externalLoadVolumeLb, "kg")).toBeCloseTo(
      453.59237,
      5,
    );
    expect(history.exercises[0]!.sets[0]!.load_lb).toBe(100);
  });

  it("rejects malformed completed set loads instead of propagating NaN", () => {
    const malformed = {
      ...set("bad-set"),
      load_lb: Number.NaN,
    } as WorkoutSetRecord;
    expect(() => calculateCompletedSetMetrics([malformed])).toThrow(
      /finite, nonnegative pounds value/,
    );
    expect(() =>
      calculateCompletedSetMetrics([
        { ...set("missing-load"), load_lb: undefined } as unknown as WorkoutSetRecord,
      ]),
    ).toThrow(/finite, nonnegative pounds value/);
  });

  it("uses timestamps as the rest timer source of truth", () => {
    expect(getRestSecondsRemaining(10_500, 1_000)).toBe(10);
    expect(getRestSecondsRemaining(1_000, 1_000)).toBe(0);
    expect(getRestSecondsRemaining(500, 1_000)).toBe(0);
    expect(getRestEndTimestamp(90, 1_000)).toBe(91_000);
    const paused = getPausedRestMilliseconds(91_000, 31_000);
    expect(paused).toBe(60_000);
    expect(getResumedRestEndTimestamp(paused, 100_000)).toBe(160_000);
    expect(() => getRestEndTimestamp(5, 1_000)).toThrow(RangeError);
  });

  it("tracks per-exercise best external load and bodyweight activity historically", () => {
    expect(getExerciseProgress([workout()])).toEqual([
      {
        key: "library:bench",
        name: "Bench press",
        date: "2026-11-06T10:00:00.000Z",
        timezone: "Asia/Manila",
        bestLoadLb: 100,
        repetitions: 20,
        externalLoadVolumeLb: 1000,
        bodyweightSets: 1,
      },
    ]);
  });
});
