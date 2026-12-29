import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import { loadProgressData } from "@/features/progress/data";
import {
  getProgressRangeStart,
  getProgressWorkoutUtcBounds,
} from "@/domain/progress/analytics";
import { getCompletedReportBounds } from "@/domain/progress/period-report";
import { addCalendarDays, getLocalDateForTimeZone } from "@/lib/dates/local-date";
import type { Database } from "@/types/database";

describe("Progress data access", () => {
  it("scopes every user-owned analytics query to the authenticated user", async () => {
    const calls: string[] = [];
    const workoutDateFilters: string[] = [];
    const userId = "00000000-0000-4000-8000-000000000001";
    const profile = {
      timezone: "Asia/Manila",
      preferred_units: "imperial" as const,
      onboarding_completed_at: "2026-01-01T00:00:00Z",
    };
    const queryData: Record<string, unknown> = {
      profiles: profile,
      body_measurements: [],
      goals: null,
      daily_targets: [],
      food_logs: [],
      workouts: [],
    };
    const client = {
      from: vi.fn((table: string) => {
        const builder = {
          select: vi.fn(() => builder),
          eq: vi.fn((column: string, value: string) => {
            calls.push(`${table}.${column}=${value}`);
            return builder;
          }),
          is: vi.fn(() => builder),
          gte: vi.fn((column: string, value: string) => {
            if (table === "workouts") workoutDateFilters.push(`gte:${column}:${value}`);
            return builder;
          }),
          lt: vi.fn((column: string, value: string) => {
            if (table === "workouts") workoutDateFilters.push(`lt:${column}:${value}`);
            return builder;
          }),
          or: vi.fn(() => builder),
          order: vi.fn(() => builder),
          limit: vi.fn(() => builder),
          in: vi.fn(() => builder),
          range: vi.fn(() => builder),
          maybeSingle: vi.fn(async () => ({
            data: queryData[table],
            error: null,
          })),
          then: (
            resolve: (value: { data: unknown; error: null }) => unknown,
            reject: (reason: unknown) => unknown,
          ) =>
            Promise.resolve({
              data: queryData[table],
              error: null,
            }).then(resolve, reject),
        };
        return builder;
      }),
    } as unknown as SupabaseClient<Database>;

    const result = await loadProgressData(client, userId, "7d");

    expect(result.error).toBeNull();
    expect(result.profile).toEqual(profile);
    expect(result.analytics?.nutrition.days).toHaveLength(7);
    expect(result.comparisonAnalytics?.nutrition.days).toHaveLength(7);
    expect(result.reports?.map((report) => report.kind)).toEqual(["week", "month"]);
    expect(result.reports?.[0]).toMatchObject({
      periodDays: 7,
      nutrition: { loggedDays: 0, calorieAverage: null },
    });
    const today = getLocalDateForTimeZone(new Date(), profile.timezone);
    const endDate = addCalendarDays(today, 1);
    const requestedStart = getProgressRangeStart(today, "7d")!;
    const selectedDays = (Date.parse(`${endDate}T00:00:00Z`) -
      Date.parse(`${requestedStart}T00:00:00Z`)) / 86_400_000;
    const comparisonStart = addCalendarDays(requestedStart, -selectedDays);
    const queryStart = [
      comparisonStart,
      ...getCompletedReportBounds(today).map((period) => period.start),
    ].sort()[0]!;
    const expectedWorkoutBounds = getProgressWorkoutUtcBounds(
      queryStart,
      endDate,
      profile.timezone,
    );
    expect(workoutDateFilters).toContain(
      `gte:completed_at:${expectedWorkoutBounds.start}`,
    );
    expect(workoutDateFilters).toContain(
      `lt:completed_at:${expectedWorkoutBounds.end}`,
    );
    for (const table of [
      "profiles",
      "body_measurements",
      "goals",
      "daily_targets",
      "food_logs",
      "workouts",
    ]) {
      expect(calls).toContain(`${table}.${table === "profiles" ? "id" : "user_id"}=${userId}`);
    }
  });

  it("supports a 12-month selected window and its preceding comparison window", async () => {
    const userId = "00000000-0000-4000-8000-000000000001";
    const today = getLocalDateForTimeZone(new Date(), "UTC");
    const measurements = [80, 79.5, 79, 78.5].flatMap((value, week) =>
      [0, 2, 5].map((offset) => {
        const date = addCalendarDays(today, week * 7 + offset - 28);
        return {
          id: date,
          measurement_type: "weight",
          unit: "kg",
          value,
          measured_at: `${date}T12:00:00.000Z`,
        };
      }),
    );
    const client = {
      from: vi.fn((table: string) => {
        const builder = {
          select: vi.fn(() => builder),
          eq: vi.fn(() => builder),
          is: vi.fn(() => builder),
          gte: vi.fn(() => builder),
          lt: vi.fn(() => builder),
          or: vi.fn(() => builder),
          order: vi.fn(() => builder),
          limit: vi.fn(() => builder),
          in: vi.fn(() => builder),
          range: vi.fn(() => builder),
          maybeSingle: vi.fn(async () => ({
            data:
              table === "profiles"
                ? {
                    timezone: "UTC",
                    preferred_units: "metric",
                    onboarding_completed_at: "2026-01-01T00:00:00Z",
                    age_years: 35,
                    height_cm: 175,
                  }
                : table === "goals"
                  ? {
                      goal_type: "lose",
                      current_weight_kg: 80,
                      target_weight_kg: 77,
                      effective_from: `${addCalendarDays(today, -35)}T10:00:00.000Z`,
                      activity_level: "moderately_active",
                    }
                  : [],
            error: null,
          })),
          then: (
            resolve: (value: { data: unknown; error: null }) => unknown,
            reject: (reason: unknown) => unknown,
          ) =>
            Promise.resolve({
              data: table === "body_measurements" ? measurements : [],
              error: null,
            }).then(resolve, reject),
        };
        return builder;
      }),
    } as unknown as SupabaseClient<Database>;

    const result = await loadProgressData(client, userId, "12m");

    expect(result.error).toBeNull();
    expect(result.analytics?.nutrition.days).toHaveLength(
      result.rangeDates.length,
    );
    expect(result.comparisonAnalytics?.nutrition.days).toHaveLength(
      result.rangeDates.length,
    );
    expect(result.analytics?.workouts.weeklyCounts.length).toBeGreaterThan(50);
    expect(result.goalTrend).toMatchObject({
      trajectory: "toward",
      projectedWeeks: 3,
      maintenance: { status: "unstable_weight" },
    });
    expect(result.profileMaintenanceCalories).toBe(2542);
  }, 30_000);

  it("includes a goal that became active on the first day of a completed report", async () => {
    const userId = "00000000-0000-4000-8000-000000000001";
    const today = getLocalDateForTimeZone(new Date(), "UTC");
    const [completedWeek] = getCompletedReportBounds(today);
    const lastReportDay = addCalendarDays(completedWeek!.endExclusive, -1);
    const goal = {
      goal_type: "lose" as const,
      current_weight_kg: 80,
      target_weight_kg: 70,
      effective_from: `${completedWeek!.start}T00:00:00.000Z`,
      activity_level: "moderately_active" as const,
    };
    const measurement = {
      id: "measurement-1",
      check_in_id: null,
      check_in_date: lastReportDay,
      notes: null,
      measurement_type: "weight",
      value: 78,
      unit: "kg",
      measured_at: `${lastReportDay}T12:00:00.000Z`,
    };
    const client = {
      from: vi.fn((table: string) => {
        const builder = {
          select: vi.fn(() => builder),
          eq: vi.fn(() => builder),
          is: vi.fn(() => builder),
          gte: vi.fn(() => builder),
          lt: vi.fn(() => builder),
          or: vi.fn(() => builder),
          order: vi.fn(() => builder),
          limit: vi.fn(() => builder),
          in: vi.fn(() => builder),
          range: vi.fn(() => builder),
          maybeSingle: vi.fn(async () => ({
            data: table === "profiles"
              ? {
                  timezone: "UTC",
                  preferred_units: "metric",
                  onboarding_completed_at: "2026-01-01T00:00:00Z",
                  age_years: 35,
                  height_cm: 175,
                }
              : table === "goals"
                ? goal
                : null,
            error: null,
          })),
          then: (
            resolve: (value: { data: unknown; error: null }) => unknown,
            reject: (reason: unknown) => unknown,
          ) =>
            Promise.resolve({
              data: table === "body_measurements" ? [measurement] : [],
              error: null,
            }).then(resolve, reject),
        };
        return builder;
      }),
    } as unknown as SupabaseClient<Database>;

    const result = await loadProgressData(client, userId, "7d");

    expect(result.error).toBeNull();
    expect(result.reports?.find((report) => report.kind === "week")?.goal).toMatchObject({
      goalType: "lose",
      progressPercent: 20,
      currentWeightKg: 78,
    });
  });

  it("loads nutrition and workout history beyond the Supabase response cap", async () => {
    const userId = "00000000-0000-4000-8000-000000000001";
    const today = getLocalDateForTimeZone(new Date(), "UTC");
    const workoutId = "workout-1";
    const rows: Record<string, Record<string, unknown>[]> = {
      profiles: [],
      goals: [],
      daily_targets: [],
      body_measurements: [],
      food_logs: Array.from({ length: 1001 }, (_, index) => ({
        id: "food-" + index,
        user_id: userId,
        local_date: today,
        meal_type: "breakfast",
        calories: 1,
        protein_g: 1,
        carbohydrates_g: 1,
        fat_g: 1,
        source: "local",
      })),
      workouts: [{
        id: workoutId,
        user_id: userId,
        name: "Strength",
        notes: "",
        status: "completed",
        started_at: today + "T08:00:00.000Z",
        completed_at: today + "T09:00:00.000Z",
        timezone: "UTC",
        created_at: today + "T08:00:00.000Z",
        updated_at: today + "T09:00:00.000Z",
      }],
      workout_exercises: Array.from({ length: 1001 }, (_, index) => ({
        id: "exercise-" + index,
        user_id: userId,
        workout_id: workoutId,
        exercise_library_id: null,
        custom_exercise_id: null,
        exercise_name_snapshot: "Squat " + index,
        primary_muscle_snapshot: "quadriceps",
        secondary_muscles_snapshot: [],
        default_measurement_type_snapshot: "reps_load",
        position: index,
        planned_rest_seconds: null,
        created_at: today + "T08:00:00.000Z",
      })),
      workout_sets: [
        ...Array.from({ length: 1001 }, (_, index) => ({
          id: "set-" + index,
          user_id: userId,
          workout_exercise_id: "exercise-" + index,
          set_number: 1,
          repetitions: 1,
          load_lb: 10,
          set_type: "working",
          completed: true,
          notes: "",
          created_at: today + "T08:00:00.000Z",
          updated_at: today + "T08:00:00.000Z",
        })),
        ...Array.from({ length: 500 }, (_, index) => ({
          id: "extra-set-" + index,
          user_id: userId,
          workout_exercise_id: "exercise-0",
          set_number: index + 2,
          repetitions: 1,
          load_lb: 10,
          set_type: "working",
          completed: true,
          notes: "",
          created_at: today + "T08:00:00.000Z",
          updated_at: today + "T08:00:00.000Z",
        })),
      ],
    };
    const rangeCalls: Record<string, number> = {};
    const ownerFilters: string[] = [];
    const orderCalls: string[] = [];
    const client = {
      from: vi.fn((table: string) => {
        let from = 0;
        let to = Number.MAX_SAFE_INTEGER;
        let filterColumn: string | null = null;
        let filterIds: unknown[] | null = null;
        const builder = {
          select: vi.fn(() => builder),
          eq: vi.fn((column: string, value: string) => {
            if (column === "user_id") ownerFilters.push(`${table}:${value}`);
            return builder;
          }),
          is: vi.fn(() => builder),
          gte: vi.fn(() => builder),
          lt: vi.fn(() => builder),
          or: vi.fn(() => builder),
          order: vi.fn((column: string) => {
            orderCalls.push(`${table}:${column}`);
            return builder;
          }),
          limit: vi.fn(() => builder),
          in: vi.fn((column: string, values: unknown[]) => {
            filterColumn = column;
            filterIds = values;
            return builder;
          }),
          range: vi.fn((start: number, end: number) => {
            from = start;
            to = end;
            rangeCalls[table] = (rangeCalls[table] ?? 0) + 1;
            return builder;
          }),
          maybeSingle: vi.fn(async () => ({
            data: table === "profiles"
              ? {
                  timezone: "UTC",
                  preferred_units: "metric",
                  onboarding_completed_at: today + "T00:00:00.000Z",
                  age_years: null,
                  height_cm: null,
                }
              : null,
            error: null,
          })),
          then: (
            resolve: (value: { data: Record<string, unknown>[]; error: null }) => unknown,
            reject: (reason: unknown) => unknown,
          ) => {
            const result = (rows[table] ?? []).filter((row) =>
              filterColumn && filterIds
                ? filterIds.includes(row[filterColumn])
                : true,
            ).slice(from, to + 1);
            return Promise.resolve({ data: result, error: null }).then(resolve, reject);
          },
        };
        return builder;
      }),
    } as unknown as SupabaseClient<Database>;

    const result = await loadProgressData(client, userId, "7d");

    expect(result.error).toBeNull();
    expect(result.analytics?.nutrition.days.find((day) => day.date === today)?.calories).toBe(1001);
    expect(result.analytics?.workouts.sets).toBe(1501);
    expect(rangeCalls.food_logs).toBe(3);
    expect(rangeCalls.workout_exercises).toBe(3);
    expect(rangeCalls.workout_sets).toBe(12);
    expect(ownerFilters).toContain(`workout_exercises:${userId}`);
    expect(ownerFilters).toContain(`workout_sets:${userId}`);
    expect(orderCalls).toContain("workout_exercises:id");
    expect(orderCalls).toContain("workout_sets:id");
  });
});
