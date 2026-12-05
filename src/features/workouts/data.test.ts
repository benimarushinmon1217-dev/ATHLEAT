import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  hasValidWorkoutSetData,
  isMissingWorkoutLoadPoundsColumn,
  loadWorkoutDashboardData,
} from "@/features/workouts/data";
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

describe("workout data reads", () => {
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
