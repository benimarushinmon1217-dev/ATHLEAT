import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  hasValidWorkoutSetData,
  isMissingWorkoutLoadPoundsColumn,
  loadWorkoutDashboardData,
  loadWorkoutPageData,
} from "@/features/workouts/data";
import { evaluateProgression } from "@/domain/workouts/progression";
import type { WorkoutSetRecord } from "@/domain/workouts/types";
import type { Database } from "@/types/database";

function createSupabaseMock(calls: string[]) {
  const dataByTable: Record<string, unknown> = {
    workouts: [],
    workout_exercises: [],
    workout_sets: [],
  };
  const queries = new Map<string, ReturnType<typeof createQuery>>();

  function createQuery(table: string) {
    const query = {
      data: dataByTable[table],
      error: null,
      select: vi.fn((columns: string) => {
        calls.push(`select:${table}:${columns}`);
        return query;
      }),
      eq: vi.fn((column: string, value: string) => {
        calls.push(`eq:${table}:${column}:${value}`);
        return query;
      }),
      gte: vi.fn((column: string, value: string) => {
        calls.push(`gte:${table}:${column}:${value}`);
        return query;
      }),
      lt: vi.fn((column: string, value: string) => {
        calls.push(`lt:${table}:${column}:${value}`);
        return query;
      }),
      in: vi.fn((column: string, values: string[]) => {
        calls.push(`in:${table}:${column}:${values.join(",")}`);
        return query;
      }),
      range: vi.fn((from: number, to: number) => {
        calls.push(`range:${table}:${from}:${to}`);
        return Promise.resolve({ data: [], error: null });
      }),
      order: vi.fn((column: string) => {
        calls.push(`order:${table}:${column}`);
        return query;
      }),
      limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
      maybeSingle: vi.fn(async () => ({ data: null, error: null })),
    };
    return query;
  }

  const supabase = {
    from: vi.fn((table: string) => {
      if (!queries.has(table)) queries.set(table, createQuery(table));
      return queries.get(table);
    }),
  } as unknown as SupabaseClient<Database>;
  return supabase;
}

function createWorkoutPageSupabaseMock(
  calls: string[],
  responses: Record<string, unknown[]>,
) {
  const callCounts = new Map<string, number>();
  const supabase = {
    from: vi.fn((table: string) => {
      const index = callCounts.get(table) ?? 0;
      callCounts.set(table, index + 1);
      calls.push(`from:${table}:${index}`);
      const result = responses[table]?.[index] ?? { data: [], error: null };
      const query = {
        select: vi.fn((columns: string) => {
          calls.push(`select:${table}:${columns}`);
          return query;
        }),
        eq: vi.fn((column: string, value: string) => {
          calls.push(`eq:${table}:${column}:${value}`);
          return query;
        }),
        gte: vi.fn((column: string, value: string) => {
          calls.push(`gte:${table}:${column}:${value}`);
          return query;
        }),
        lt: vi.fn((column: string, value: string) => {
          calls.push(`lt:${table}:${column}:${value}`);
          return query;
        }),
        in: vi.fn((column: string, values: string[]) => {
          calls.push(`in:${table}:${column}:${values.join(",")}`);
          return query;
        }),
        order: vi.fn((column: string, options?: { ascending?: boolean }) => {
          calls.push(`order:${table}:${column}:${options?.ascending ?? true}`);
          return query;
        }),
        range: vi.fn((from: number, to: number) => {
          calls.push(`range:${table}:${from}:${to}`);
          return query;
        }),
        limit: vi.fn((value: number) => {
          calls.push(`limit:${table}:${value}`);
          return Promise.resolve(result);
        }),
        maybeSingle: vi.fn(() => Promise.resolve(result)),
        then: (
          resolve: (value: unknown) => unknown,
          reject?: (reason: unknown) => unknown,
        ) => Promise.resolve(result).then(resolve, reject),
      };
      return query;
    }),
  };
  return supabase as unknown as SupabaseClient<Database>;
}

describe("workout data reads", () => {
  it("uses recent owner-scoped workouts for progression without widening visible period history", async () => {
    const calls: string[] = [];
    const userId = "00000000-0000-4000-8000-000000000001";
    const workouts = [1, 2, 3].map((index) => ({
      id: `older-${index}`,
      user_id: userId,
      status: "completed",
      completed_at: `2026-10-0${index}T12:00:00.000Z`,
      timezone: "Asia/Manila",
    }));
    const exerciseIds = workouts.map((workout) => `exercise-${workout.id}`);
    const result = await loadWorkoutPageData(
      createWorkoutPageSupabaseMock(calls, {
        exercise_library: [{ data: [], error: null }],
        custom_exercises: [{ data: [], error: null }],
        workouts: [
          { data: null, error: null },
          { data: [], error: null },
          { data: workouts, error: null },
        ],
        workout_exercises: [
          {
            data: workouts.map((workout, index) => ({
              id: exerciseIds[index],
              user_id: userId,
              workout_id: workout.id,
              exercise_library_id: "library-exercise",
              custom_exercise_id: null,
              position: 0,
            })),
            error: null,
          },
        ],
        workout_sets: [
          {
            data: exerciseIds.map((exerciseId, index) => ({
              id: `set-${index}`,
              user_id: userId,
              workout_exercise_id: exerciseId,
              set_number: 1,
              repetitions: 13,
              load_lb: 100,
              set_type: "working",
              completed: true,
              notes: null,
              created_at: `2026-10-0${index + 1}T12:00:00.000Z`,
              updated_at: `2026-10-0${index + 1}T12:00:00.000Z`,
            })),
            error: null,
          },
        ],
      }),
      userId,
      "2026-12-28",
      "Asia/Manila",
      "week",
    );

    expect(result.error).toBeNull();
    expect(result.history).toEqual([]);
    expect(result.progressionSessions).toHaveLength(1);
    expect(result.progressionHistoryIncomplete).toBe(false);
    const [, recentSessions] = result.progressionSessions[0];
    expect(recentSessions).toHaveLength(3);
    expect(
      evaluateProgression(recentSessions, {
        strategy: "double",
        targetReps: 12,
        minimumReps: 8,
        pain: "absent",
      }),
    ).toBe("consider_load");
    const recentStart = calls.indexOf("from:workouts:2");
    const detailsStart = calls.indexOf("from:workout_exercises:0");
    const recentQuery = calls.slice(recentStart, detailsStart);
    expect(recentQuery).toContain(`eq:workouts:user_id:${userId}`);
    expect(recentQuery).toContain("eq:workouts:status:completed");
    expect(recentQuery).toContain("order:workouts:completed_at:false");
    expect(recentQuery).toContain("limit:workouts:51");
  });

  it("marks progression advice incomplete when more than 50 workouts exist", async () => {
    const userId = "00000000-0000-4000-8000-000000000001";
    const workouts = Array.from({ length: 51 }, (_, index) => ({
      id: `workout-${index}`,
      user_id: userId,
      status: "completed",
      completed_at: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
      timezone: "Asia/Manila",
    }));
    const calls: string[] = [];
    const result = await loadWorkoutPageData(
      createWorkoutPageSupabaseMock(calls, {
        exercise_library: [{ data: [], error: null }],
        custom_exercises: [{ data: [], error: null }],
        workouts: [
          { data: null, error: null },
          { data: [], error: null },
          { data: workouts, error: null },
        ],
        workout_exercises: [{ data: [], error: null }],
      }),
      userId,
      "2026-12-28",
      "Asia/Manila",
      "week",
    );

    expect(result.progressionHistoryIncomplete).toBe(true);
    expect(calls).toContain("limit:workouts:51");
    const detailWorkoutIds = calls
      .find((call) => call.startsWith("in:workout_exercises:workout_id:"))
      ?.slice("in:workout_exercises:workout_id:".length)
      .split(",");
    expect(detailWorkoutIds).toHaveLength(50);
  });

  it("loads custom exercises and workout details beyond the Supabase response cap", async () => {
    const userId = "00000000-0000-4000-8000-000000000001";
    const workout = {
      id: "workout-large",
      user_id: userId,
      name: "High volume",
      notes: "",
      status: "completed",
      started_at: "2026-12-28T08:00:00.000Z",
      completed_at: "2026-12-28T09:00:00.000Z",
      timezone: "Asia/Manila",
      created_at: "2026-12-28T08:00:00.000Z",
      updated_at: "2026-12-28T09:00:00.000Z",
    };
    const exercises = Array.from({ length: 501 }, (_, index) => ({
      id: "exercise-" + index,
      user_id: userId,
      workout_id: workout.id,
      exercise_library_id: "library-exercise",
      custom_exercise_id: null,
      exercise_name_snapshot: "Squat " + index,
      primary_muscle_snapshot: "quadriceps",
      secondary_muscles_snapshot: [],
      default_measurement_type_snapshot: "reps_load",
      position: index,
    }));
    const sets = Array.from({ length: 1001 }, (_, index) => ({
      id: "set-" + index,
      user_id: userId,
      workout_exercise_id: "exercise-0",
      set_number: index + 1,
      repetitions: 5,
      load_lb: 100,
      set_type: "working",
      completed: true,
      notes: "",
      created_at: "2026-12-28T08:00:00.000Z",
      updated_at: "2026-12-28T08:00:00.000Z",
    }));
    const customExercises = Array.from({ length: 1001 }, (_, index) => ({
      id: "custom-exercise-" + index,
      user_id: userId,
      name: "Custom " + index,
    }));
    const calls: string[] = [];
    const result = await loadWorkoutPageData(
      createWorkoutPageSupabaseMock(calls, {
        exercise_library: [{ data: [], error: null }],
        custom_exercises: [
          { data: customExercises.slice(0, 500), error: null },
          { data: customExercises.slice(500, 1000), error: null },
          { data: customExercises.slice(1000), error: null },
        ],
        workouts: [
          { data: null, error: null },
          { data: [workout], error: null },
          { data: [workout], error: null },
        ],
        workout_exercises: [
          { data: exercises.slice(0, 500), error: null },
          { data: exercises.slice(500), error: null },
        ],
        workout_sets: [
          { data: sets.slice(0, 500), error: null },
          { data: sets.slice(500, 1000), error: null },
          { data: sets.slice(1000), error: null },
          { data: [], error: null },
          { data: [], error: null },
          { data: [], error: null },
          { data: [], error: null },
          { data: [], error: null },
        ],
      }),
      userId,
      "2026-12-28",
      "Asia/Manila",
      "week",
    );

    expect(result.error).toBeNull();
    expect(result.customExercises).toHaveLength(1001);
    expect(result.history[0]?.exercises).toHaveLength(501);
    expect(result.history[0]?.exercises[0]?.sets).toHaveLength(1001);
    expect(result.history[0]?.exercises[0]?.sets.at(-1)?.id).toBe("set-1000");
    expect(calls.filter((call) => call.startsWith("range:workout_exercises:"))).toEqual([
      "range:workout_exercises:0:499",
      "range:workout_exercises:500:999",
    ]);
    expect(calls.filter((call) => call.startsWith("range:custom_exercises:"))).toEqual([
      "range:custom_exercises:0:499",
      "range:custom_exercises:500:999",
      "range:custom_exercises:1000:1499",
    ]);
    expect(calls.filter((call) => call.startsWith("range:workout_sets:"))).toEqual([
      "range:workout_sets:0:499",
      "range:workout_sets:500:999",
      "range:workout_sets:1000:1499",
      "range:workout_sets:0:499",
      "range:workout_sets:0:499",
      "range:workout_sets:0:499",
      "range:workout_sets:0:499",
      "range:workout_sets:0:499",
    ]);
    expect(calls).toContain(`eq:workout_exercises:user_id:${userId}`);
    expect(calls).toContain(`eq:workout_sets:user_id:${userId}`);
    expect(calls).toContain(`in:workout_exercises:workout_id:${workout.id}`);
  });

  it("keeps workout logging available when the supplemental progression query fails", async () => {
    const result = await loadWorkoutPageData(
      createWorkoutPageSupabaseMock([], {
        exercise_library: [{ data: [], error: null }],
        custom_exercises: [{ data: [], error: null }],
        workouts: [
          { data: null, error: null },
          { data: [], error: null },
          { data: null, error: { message: "network unavailable" } },
        ],
      }),
      "00000000-0000-4000-8000-000000000001",
      "2026-12-28",
      "Asia/Manila",
      "week",
    );

    expect(result).toMatchObject({
      activeWorkout: null,
      history: [],
      progressionSessions: [],
      progressionHistoryIncomplete: true,
      error: null,
    });
  });

  it("warns when supplemental progression details fail without blocking workout logging", async () => {
    const userId = "00000000-0000-4000-8000-000000000001";
    const result = await loadWorkoutPageData(
      createWorkoutPageSupabaseMock([], {
        exercise_library: [{ data: [], error: null }],
        custom_exercises: [{ data: [], error: null }],
        workouts: [
          { data: null, error: null },
          { data: [], error: null },
          {
            data: [{
              id: "older",
              user_id: userId,
              status: "completed",
              completed_at: "2026-10-01T12:00:00.000Z",
              timezone: "Asia/Manila",
            }],
            error: null,
          },
        ],
        workout_exercises: [{ data: null, error: { message: "network unavailable" } }],
      }),
      userId,
      "2026-12-28",
      "Asia/Manila",
      "week",
    );

    expect(result).toMatchObject({
      activeWorkout: null,
      history: [],
      progressionSessions: [],
      progressionHistoryIncomplete: true,
      error: null,
    });
  });

  it("uses the owner and local-week time boundaries for dashboard workout data", async () => {
    const calls: string[] = [];
    const result = await loadWorkoutDashboardData(
      createSupabaseMock(calls),
      "00000000-0000-4000-8000-000000000001",
      "2026-03-08",
      "America/Los_Angeles",
    );

    expect(result).toMatchObject({
      weekly: [],
      recent: null,
      hasActiveWorkout: false,
      error: null,
    });
    expect(calls).toContain(
      "eq:workouts:user_id:00000000-0000-4000-8000-000000000001",
    );
    expect(calls).toContain("order:workouts:completed_at");
    expect(calls).toContain("order:workouts:id");
    expect(calls).toContain("gte:workouts:completed_at:2026-03-02T08:00:00.000Z");
    expect(calls).toContain("lt:workouts:completed_at:2026-03-09T07:00:00.000Z");
  });

  it("accepts finite pound loads and null bodyweight loads but rejects missing or invalid values", () => {
    const valid = {
      id: "set-1",
      user_id: "user-1",
      workout_exercise_id: "exercise-1",
      set_number: 1,
      repetitions: 8,
      load_lb: 100,
      set_type: "working",
      completed: true,
      notes: "",
      created_at: "2026-03-08T12:00:00.000Z",
      updated_at: "2026-03-08T12:00:00.000Z",
    } satisfies WorkoutSetRecord;
    expect(hasValidWorkoutSetData([valid])).toBe(true);
    expect(hasValidWorkoutSetData([{ ...valid, load_lb: null }])).toBe(true);
    expect(hasValidWorkoutSetData([])).toBe(true);
    expect(
      hasValidWorkoutSetData([
        { ...valid, load_lb: Number.NaN } as WorkoutSetRecord,
      ]),
    ).toBe(false);
    expect(
      hasValidWorkoutSetData([
        { ...valid, load_lb: undefined } as unknown as WorkoutSetRecord,
      ]),
    ).toBe(false);
    expect(
      hasValidWorkoutSetData([{ ...valid, repetitions: 0 }]),
    ).toBe(false);
  });

  it("recognizes missing load_lb schema errors without classifying unrelated errors", () => {
    expect(
      isMissingWorkoutLoadPoundsColumn({
        code: "42703",
        message: 'column workout_sets.load_lb does not exist',
      }),
    ).toBe(true);
    expect(
      isMissingWorkoutLoadPoundsColumn({
        code: "42501",
        message: "permission denied for table workout_sets",
      }),
    ).toBe(false);
  });
});
