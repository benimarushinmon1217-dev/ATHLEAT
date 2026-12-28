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
    expect(recentQuery).toContain("limit:workouts:50");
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
