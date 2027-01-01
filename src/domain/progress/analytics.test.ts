import { describe, expect, it } from "vitest";

import {
  buildProgressAnalytics,
  getProgressDates,
  getProgressRangeStart,
  getProgressUtcBounds,
  getProgressWorkoutUtcBounds,
  getRollingWeightTrend,
} from "@/domain/progress/analytics";
import type { FoodLog } from "@/domain/nutrition/types";
import type { WorkoutSetRecord, WorkoutWithExercises } from "@/domain/workouts/types";

const set = (
  id: string,
  overrides: Partial<WorkoutSetRecord> = {},
): WorkoutSetRecord => ({
  id,
  user_id: "user-1",
  workout_exercise_id: `exercise-${id}`,
  set_number: 1,
  repetitions: 10,
  load_lb: 100,
  set_type: "working",
  completed: true,
  notes: "",
  created_at: "2026-03-08T10:00:00.000Z",
  updated_at: "2026-03-08T10:00:00.000Z",
  ...overrides,
});

const workout = (
  id: string,
  overrides: Partial<WorkoutWithExercises> = {},
): WorkoutWithExercises => ({
  id,
  user_id: "user-1",
  name: "Session",
  notes: "",
  status: "completed",
  started_at: "2026-03-08T10:00:00.000Z",
  completed_at: "2026-03-08T11:00:00.000Z",
  timezone: "Asia/Manila",
  created_at: "2026-03-08T10:00:00.000Z",
  updated_at: "2026-03-08T11:00:00.000Z",
  exercises: [
    {
      id: `exercise-${id}`,
      user_id: "user-1",
      workout_id: id,
      exercise_library_id: "bench-press",
      custom_exercise_id: null,
      exercise_name_snapshot: "Bench press",
      primary_muscle_snapshot: "chest",
      default_measurement_type_snapshot: "reps_load",
      position: 0,
      created_at: "2026-03-08T10:00:00.000Z",
      sets: [set(`set-${id}`)],
    },
  ],
  ...overrides,
});

const foodLog = (overrides: Partial<FoodLog> = {}): FoodLog =>
  ({
    id: "food-1",
    user_id: "user-1",
    food_item_id: null,
    food_name_snapshot: "Oats",
    brand_snapshot: null,
    source: "usda",
    data_type_snapshot: "Foundation",
    source_food_id: "123",
    barcode: null,
    source_attribution: "USDA",
    meal_type: "breakfast",
    serving_description: "100 g",
    serving_size: 100,
    serving_unit: "g",
    nutrient_basis: "per_100g",
    basis_quantity: 100,
    basis_unit: "g",
    basis_calories: 150,
    basis_protein_g: 5,
    basis_carbohydrates_g: 27,
    basis_fat_g: 3,
    quantity: 100,
    quantity_unit: "g",
    calories: 150,
    protein_g: 5,
    carbohydrates_g: 27,
    fat_g: 3,
    estimation_confidence: null,
    estimation_note: null,
    logged_at: "2026-03-08T02:00:00.000Z",
    local_date: "2026-03-08",
    timezone: "Asia/Manila",
    created_at: "2026-03-08T02:00:00.000Z",
    updated_at: "2026-03-08T02:00:00.000Z",
    ...overrides,
  }) as FoodLog;

describe("progress analytics", () => {
  it("attributes workout days by the timezone saved with each workout", () => {
    const result = buildProgressAnalytics({
      dates: ["2026-03-09"],
      timeZone: "UTC",
      measurements: [],
      goal: null,
      targets: [],
      foodLogs: [],
      workouts: [
        workout("manila-workout", {
          completed_at: "2026-03-08T16:30:00.000Z",
          timezone: "Asia/Manila",
        }),
      ],
    });

    expect(result.workouts.completed).toBe(1);
    expect(result.workouts.weeklyCounts).toEqual([
      { weekStart: "2026-03-09", count: 1 },
    ]);
    expect(result.workouts.muscleTraining[0]?.sessions[0]?.date).toBe(
      "2026-03-09",
    );
    expect(result.workouts.progression[0]?.date).toBe("2026-03-09");
  });

  it("widens workout reads enough to cover saved timezones across date boundaries", () => {
    for (const [queryTimezone, savedTimezone] of [
      ["Pacific/Kiritimati", "Etc/GMT+12"],
      ["Etc/GMT+12", "Pacific/Kiritimati"],
    ]) {
      const queryBounds = getProgressWorkoutUtcBounds(
        "2026-03-08",
        "2026-03-09",
        queryTimezone,
      );
      const savedDateBounds = getProgressUtcBounds(
        "2026-03-08",
        "2026-03-09",
        savedTimezone,
      );

      expect(Date.parse(queryBounds.start!)).toBeLessThanOrEqual(
        Date.parse(savedDateBounds.start!),
      );
      expect(Date.parse(queryBounds.end)).toBeGreaterThanOrEqual(
        Date.parse(savedDateBounds.end),
      );
    }
  });

  it("marks days containing estimated calorie entries without dropping their logged totals", () => {
    const result = buildProgressAnalytics({
      dates: ["2026-03-08"],
      timeZone: "Asia/Manila",
      measurements: [],
      goal: null,
      targets: [],
      foodLogs: [
        foodLog(),
        foodLog({ id: "estimated", source: "user_estimated", calories: 200 }),
      ],
      workouts: [],
    });
    expect(result.nutrition.days[0]).toMatchObject({
      calories: 350,
      hasEstimatedCalories: true,
    });
  });

  it("groups completed sets by stored primary muscle and local workout session", () => {
    const completed = workout("completed", {
      completed_at: "2026-03-07T17:00:00.000Z",
    });
    const chest = completed.exercises[0]!;
    completed.exercises = [
      {
        ...chest,
        secondary_muscles_snapshot: ["triceps", "triceps", "chest"],
        sets: [
          set("loaded", { repetitions: 5, load_lb: 80, set_type: "warm_up" }),
          set("unfinished", { completed: false }),
          set("invalid", { repetitions: 0 }),
        ],
      },
      {
        ...chest,
        id: "second-chest",
        secondary_muscles_snapshot: ["triceps"],
        sets: [set("bodyweight", { load_lb: null })],
      },
      {
        ...chest,
        id: "second-muscle",
        primary_muscle_snapshot: "back",
        secondary_muscles_snapshot: null,
        sets: [set("back", { repetitions: 7, load_lb: 40 })],
      },
    ];
    const result = buildProgressAnalytics({
      dates: ["2026-03-08"],
      timeZone: "Asia/Manila",
      measurements: [],
      goal: null,
      targets: [],
      foodLogs: [],
      workouts: [
        completed,
        workout("outside", { completed_at: "2026-03-07T15:00:00.000Z" }),
        workout("active", { status: "in_progress" }),
      ],
    });

    expect(result.workouts.muscleTraining).toEqual([
      {
        muscle: "chest",
        sessions: [{
          date: "2026-03-08",
          workoutId: "completed",
          workoutName: "Session",
          sets: 2,
          volumeLbReps: 400,
        }],
      },
      {
        muscle: "back",
        sessions: [{
          date: "2026-03-08",
          workoutId: "completed",
          workoutName: "Session",
          sets: 1,
          volumeLbReps: 280,
        }],
      },
    ]);
    expect(result.workouts.secondaryMuscleTraining).toEqual([{
      muscle: "triceps",
      sessions: [{
        date: "2026-03-08",
        workoutId: "completed",
        workoutName: "Session",
        sets: 2,
      }],
    }]);
  });

  it("averages recorded local days within the inclusive seven-day window", () => {
    expect(
      getRollingWeightTrend([
        { date: "2026-03-01", valueKg: 84 },
        { date: "2026-03-01", valueKg: 82 },
        { date: "2026-03-07", valueKg: 80 },
        { date: "2026-03-08", valueKg: 78 },
        { date: "2026-03-18", valueKg: 76 },
      ]),
    ).toEqual([
      { date: "2026-03-01", valueKg: null },
      { date: "2026-03-07", valueKg: 81 },
      { date: "2026-03-08", valueKg: 79 },
      { date: "2026-03-18", valueKg: null },
    ]);
    expect(getRollingWeightTrend([])).toEqual([]);
  });

  it("calculates selected date starts and timezone-aware exclusive boundaries", () => {
    expect(getProgressRangeStart("2026-03-08", "7d")).toBe("2026-03-02");
    expect(getProgressRangeStart("2026-03-08", "30d")).toBe("2026-02-07");
    expect(getProgressRangeStart("2026-03-08", "90d")).toBe("2025-12-09");
    expect(getProgressRangeStart("2026-03-08", "12m")).toBe("2025-03-08");
    expect(getProgressRangeStart("2026-03-08", "all")).toBeNull();
    expect(getProgressDates("2026-03-07", "2026-03-10")).toEqual([
      "2026-03-07",
      "2026-03-08",
      "2026-03-09",
    ]);
    expect(
      getProgressUtcBounds(
        "2026-03-08",
        "2026-03-09",
        "America/Los_Angeles",
      ),
    ).toEqual({
      start: "2026-03-08T08:00:00.000Z",
      end: "2026-03-09T07:00:00.000Z",
    });
  });

  it("calculates recorded weight change and goal progress without fabricating missing measurements", () => {
    const result = buildProgressAnalytics({
      dates: ["2026-03-07", "2026-03-08"],
      timeZone: "Asia/Manila",
      measurements: [
        {
          id: "weight-1",
          measurement_type: "weight",
          value: 80,
          unit: "kg",
          measured_at: "2026-03-07T04:00:00.000Z",
          localDate: "2026-03-07",
        },
        {
          id: "weight-2",
          measurement_type: "weight",
          value: 78,
          unit: "kg",
          measured_at: "2026-03-08T04:00:00.000Z",
          localDate: "2026-03-08",
        },
      ],
      goal: {
        goal_type: "lose",
        current_weight_kg: 80,
        target_weight_kg: 70,
      },
      targets: [],
      foodLogs: [],
      workouts: [],
    });

    expect(result.body).toMatchObject({
      startingWeightKg: 80,
      currentWeightKg: 78,
      weightChangeKg: -2,
    });
    expect(result.goal).toMatchObject({
      progressPercent: 20,
      remainingKg: 8,
      status: "progressing",
    });

    const missing = buildProgressAnalytics({
      dates: ["2026-03-08"],
      timeZone: "Asia/Manila",
      measurements: [],
      goal: {
        goal_type: "lose",
        current_weight_kg: 80,
        target_weight_kg: 70,
      },
      targets: [],
      foodLogs: [],
      workouts: [],
    });
    expect(missing.body.currentWeightKg).toBeNull();
    expect(missing.goal.progressPercent).toBeNull();
    expect(missing.goal.status).toBe("unavailable");
  });

  it("calculates body measurement changes only within the selected range and groups check-ins", () => {
    const makeMeasurement = (
      id: string,
      measurementType: "weight" | "waist" | "body_fat",
      value: number,
      localDate: string,
      checkInId: string,
      checkInDate: string,
      notes = "",
    ) => ({
      id,
      check_in_id: checkInId,
      check_in_date: checkInDate,
      notes,
      measurement_type: measurementType,
      value,
      unit:
        measurementType === "weight"
          ? ("kg" as const)
          : measurementType === "waist"
            ? ("cm" as const)
            : ("percent" as const),
      measured_at: `${localDate}T12:00:00.000Z`,
      localDate,
    });
    const result = buildProgressAnalytics({
      dates: ["2026-03-07", "2026-03-08"],
      timeZone: "UTC",
      measurements: [
        makeMeasurement("old-weight", "weight", 90, "2026-03-06", "old", "2026-03-06"),
        makeMeasurement("weight-1", "weight", 80, "2026-03-07", "check-1", "2026-03-07", "First"),
        makeMeasurement("waist-1", "waist", 90, "2026-03-07", "check-1", "2026-03-07", "First"),
        makeMeasurement("fat-1", "body_fat", 25, "2026-03-07", "check-1", "2026-03-07", "First"),
        makeMeasurement("weight-2", "weight", 78, "2026-03-08", "check-2", "2026-03-08", "Second"),
        makeMeasurement("waist-2", "waist", 88, "2026-03-08", "check-2", "2026-03-08", "Second"),
        makeMeasurement("fat-2", "body_fat", 23, "2026-03-08", "check-2", "2026-03-08", "Second"),
      ],
      goal: null,
      targets: [],
      foodLogs: [],
      workouts: [],
    });

    expect(result.body.weightChangeKg).toBe(-2);
    expect(result.body.latestMeasurements.waist.change).toBe(-2);
    expect(result.body.latestMeasurements.body_fat.change).toBe(-2);
    expect(result.body.checkIns).toHaveLength(2);
    expect(result.body.checkInCount).toBe(2);
    expect(result.body.checkIns[0]).toMatchObject({
      id: "check-2",
      date: "2026-03-08",
      weightKg: 78,
      waistCm: 88,
      bodyFatPercent: 23,
      notes: "Second",
      editable: true,
    });
  });

  it("keeps measurement changes unavailable with fewer than two in-range values", () => {
    const result = buildProgressAnalytics({
      dates: ["2026-03-08"],
      timeZone: "UTC",
      measurements: [
        {
          id: "single-weight",
          measurement_type: "weight",
          value: 80,
          unit: "kg",
          measured_at: "2026-03-08T09:00:00Z",
          localDate: "2026-03-08",
        },
        {
          id: "single-waist",
          measurement_type: "waist",
          value: 80,
          unit: "cm",
          measured_at: "2026-03-08T10:00:00Z",
          localDate: "2026-03-08",
        },
        {
          id: "outside-waist",
          measurement_type: "waist",
          value: 90,
          unit: "cm",
          measured_at: "2026-03-07T10:00:00Z",
          localDate: "2026-03-07",
        },
      ],
      goal: null,
      targets: [],
      foodLogs: [],
      workouts: [],
    });
    expect(result.body.latestMeasurements.waist).toMatchObject({
      current: 80,
      change: null,
    });
    expect(result.body.weightChangeKg).toBeNull();
  });

  it("aggregates only valid completed workout sets, keeping bodyweight separate", () => {
    const completed = workout("workout-1", {
      exercises: [
        {
          ...workout("temporary").exercises[0]!,
          id: "exercise-1",
          workout_id: "workout-1",
          sets: [
            set("loaded", { repetitions: 10, load_lb: 100 }),
            set("bodyweight", { repetitions: 8, load_lb: null }),
            set("incomplete", { completed: false }),
            set("invalid", { load_lb: Number.NaN }),
          ],
        },
        {
          ...workout("temporary").exercises[0]!,
          id: "exercise-unfinished",
          workout_id: "workout-1",
          exercise_library_id: "triceps-pushdown",
          exercise_name_snapshot: "Triceps pushdown",
          primary_muscle_snapshot: "triceps",
          sets: [set("unfinished-only", { completed: false })],
        },
      ],
    });
    const unfinished = workout("workout-2", {
      status: "in_progress",
      completed_at: null,
    });
    const result = buildProgressAnalytics({
      dates: ["2026-03-08"],
      timeZone: "Asia/Manila",
      measurements: [],
      goal: null,
      targets: [],
      foodLogs: [],
      workouts: [completed, unfinished],
    });
    expect(result.workouts).toMatchObject({
      completed: 1,
      sets: 2,
      repetitions: 18,
      volumeLbReps: 1000,
      bodyweightSets: 1,
      personalRecords: [{ name: "Bench press", loadLb: 100 }],
      progression: [
        {
          key: "bench-press",
          name: "Bench press",
          date: "2026-03-08",
          bestLoadLb: 100,
          volumeLbReps: 1000,
          repetitions: 10,
        },
      ],
    });
    expect(result.workouts.averageVolumeLbRepsPerWorkout).toBe(1000);
    expect(result.workouts.weeklyCounts).toEqual([
      { weekStart: "2026-03-08", count: 1 },
    ]);
    expect(result.workouts.mostFrequentExercises).toEqual([
      { key: "bench-press", name: "Bench press", sessions: 1 },
    ]);
  });

  it("uses the historical target effective on each local date and distinguishes no-log days", () => {
    const result = buildProgressAnalytics({
      dates: ["2026-03-07", "2026-03-08"],
      timeZone: "Asia/Manila",
      measurements: [],
      goal: null,
      targets: [
        {
          calories: 2000,
          protein_g: 100,
          carbohydrates_g: 200,
          fat_g: 67,
          effective_from: "2026-01-01T00:00:00.000Z",
          effective_to: "2026-03-08T00:00:00.000Z",
        },
        {
          calories: 2400,
          protein_g: 120,
          carbohydrates_g: 250,
          fat_g: 80,
          effective_from: "2026-03-08T00:00:00.000Z",
          effective_to: null,
        },
      ],
      foodLogs: [foodLog()],
      workouts: [],
    });
    expect(result.nutrition.days[0]).toMatchObject({
      date: "2026-03-07",
      hasLogs: false,
      calories: null,
      targetCalories: 2000,
    });
    expect(result.nutrition.days[1]).toMatchObject({
      date: "2026-03-08",
      hasLogs: true,
      calories: 150,
      targetCalories: 2400,
    });
    expect(result.nutrition.averages).toMatchObject({
      calories: 150,
      proteinG: 5,
      carbohydratesG: 27,
      fatG: 3,
    });
    expect(result.nutrition.adherencePercent).toBe(0);
    expect(result.nutrition.adherenceDayCount).toBe(1);
    expect(result.nutrition.proteinTargetPercent).toBe(0);
    expect(result.nutrition.proteinTargetDayCount).toBe(1);
  });

  it("compares date windows independently and counts working-set progression only", () => {
    const previousWorkout = workout("previous-workout", {
      completed_at: "2026-03-01T11:00:00.000Z",
      exercises: [
        {
          ...workout("temporary").exercises[0]!,
          id: "previous-exercise",
          workout_id: "previous-workout",
          sets: [
            set("warmup", {
              set_type: "warm_up",
              load_lb: 300,
            }),
            set("working", { load_lb: 100, set_type: "working" }),
          ],
        },
      ],
    });
    const currentWorkout = workout("current-workout", {
      completed_at: "2026-03-08T11:00:00.000Z",
      exercises: [
        {
          ...workout("temporary").exercises[0]!,
          id: "current-exercise",
          workout_id: "current-workout",
          sets: [
            set("current-warmup", {
              set_type: "warm_up",
              load_lb: 350,
            }),
            set("current-working", {
              load_lb: 120,
              set_type: "working",
            }),
          ],
        },
      ],
    });
    const current = buildProgressAnalytics({
      dates: ["2026-03-08", "2026-03-09"],
      timeZone: "UTC",
      measurements: [],
      goal: null,
      targets: [],
      foodLogs: [],
      workouts: [previousWorkout, currentWorkout],
    });
    const previous = buildProgressAnalytics({
      dates: ["2026-03-01", "2026-03-02"],
      timeZone: "UTC",
      measurements: [],
      goal: null,
      targets: [],
      foodLogs: [],
      workouts: [previousWorkout, currentWorkout],
    });

    expect(current.workouts.completed).toBe(1);
    expect(previous.workouts.completed).toBe(1);
    expect(current.workouts.personalRecords).toEqual([
      { name: "Bench press", loadLb: 120 },
    ]);
    expect(current.workouts.progression[0]).toMatchObject({
      bestLoadLb: 120,
      repetitions: 10,
    });
  });

  it("does not compute a percentage for maintenance or unavailable goals", () => {
    const result = buildProgressAnalytics({
      dates: ["2026-03-08"],
      timeZone: "UTC",
      measurements: [{
        id: "weight",
        measurement_type: "weight",
        value: 80,
        unit: "kg",
        measured_at: "2026-03-08T10:00:00Z",
        localDate: "2026-03-08",
      }],
      goal: {
        goal_type: "maintain",
        current_weight_kg: 80,
        target_weight_kg: 80,
      },
      targets: [],
      foodLogs: [],
      workouts: [],
    });
    expect(result.goal.progressPercent).toBeNull();
    expect(result.goal.status).toBe("maintaining");
  });

  it("keeps unavailable analytics distinct from zero when the range has no records", () => {
    const result = buildProgressAnalytics({
      dates: ["2026-03-08"],
      timeZone: "UTC",
      measurements: [],
      goal: null,
      targets: [],
      foodLogs: [],
      workouts: [],
    });

    expect(result.body.currentWeightKg).toBeNull();
    expect(result.body.weightChangeKg).toBeNull();
    expect(result.workouts.completed).toBe(0);
    expect(result.workouts.volumeLbReps).toBe(0);
    expect(result.nutrition.days[0]).toMatchObject({
      hasLogs: false,
      calories: null,
      proteinG: null,
      targetCalories: null,
    });
    expect(result.nutrition.averages).toEqual({
      calories: null,
      proteinG: null,
      carbohydratesG: null,
      fatG: null,
    });
    expect(result.goal.progressPercent).toBeNull();
  });
});
