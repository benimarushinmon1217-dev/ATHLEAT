import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));

import { loadIntelligenceContext } from "@/services/ai/intelligence-context";
import { getProgressWorkoutUtcBounds } from "@/domain/progress/analytics";
import type { FoodLog } from "@/domain/nutrition/types";
import type { Database } from "@/types/database";

function foodLog(
  id: string,
  source: FoodLog["source"],
  name = "Test meal",
): FoodLog {
  return {
    id,
    user_id: "authenticated-user",
    food_item_id: null,
    food_name_snapshot: name,
    brand_snapshot: null,
    source,
    data_type_snapshot: null,
    source_food_id: null,
    barcode: null,
    source_attribution: source,
    meal_type: "breakfast",
    serving_description: "one serving",
    serving_size: 1,
    serving_unit: "piece",
    nutrient_basis: "per_serving",
    basis_quantity: 1,
    basis_unit: "serving",
    basis_calories: 300,
    basis_protein_g: 20,
    basis_carbohydrates_g: 30,
    basis_fat_g: 10,
    quantity: 1,
    quantity_unit: "serving",
    calories: 300,
    protein_g: 20,
    carbohydrates_g: 30,
    fat_g: 10,
    estimation_confidence: source === "ai_estimated" ? "low" : null,
    estimation_note: source === "ai_estimated" ? "Portion assumed." : null,
    logged_at: "2026-11-05T08:00:00.000Z",
    local_date: "2026-11-05",
    timezone: "UTC",
    created_at: "2026-11-05T08:00:00.000Z",
    updated_at: "2026-11-05T08:00:00.000Z",
  };
}

function mockSupabase(
  overrides: Record<string, unknown> = {},
  calls: string[] = [],
) {
  const rows: Record<string, unknown> = {
    profiles: {
      age_years: 31,
      height_cm: 172,
      timezone: "UTC",
      preferred_units: "metric",
    },
    goals: null,
    body_measurements: [],
    daily_targets: [],
    food_logs: [],
    workouts: [],
    workout_exercises: [],
    workout_sets: [],
    exercise_library: [],
    custom_exercises: [],
    ...overrides,
  };
  const client = {
    from: vi.fn((table: string) => {
      const builder: Record<string, unknown> = {};
      const equalityFilters: Array<[string, unknown]> = [];
      const filteredRows = () => {
        const source = rows[table];
        if (source === null) return null;
        const tableRows = source ?? [];
        if (!Array.isArray(tableRows)) return tableRows;
        return tableRows.filter((row) =>
          equalityFilters.every(
            ([column, value]) =>
              (row as Record<string, unknown>)[column] === value,
          ),
        );
      };
      for (const method of [
        "select",
        "eq",
        "is",
        "gte",
        "lt",
        "or",
        "order",
        "limit",
        "in",
      ]) {
        builder[method] = vi.fn((column?: string, value?: unknown) => {
          if (method === "eq") {
            calls.push(`${table}.${column}=${value}`);
            equalityFilters.push([column ?? "", value]);
          } else if (method === "gte" || method === "lt") {
            calls.push(`${table}.${method}(${column}=${value})`);
          }
          return builder;
        });
      }
      builder.maybeSingle = vi.fn(async () => {
        const result = filteredRows();
        return {
          data: Array.isArray(result) ? result[0] ?? null : result,
          error: null,
        };
      });
      builder.then = (
        resolve: (value: { data: unknown; error: null }) => unknown,
        reject: (reason: unknown) => unknown,
      ) =>
        Promise.resolve({ data: filteredRows(), error: null }).then(
          resolve,
          reject,
        );
      return builder;
    }),
  } as unknown as SupabaseClient<Database>;
  return client;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("ATHLEAT Intelligence context preparation", () => {
  it("uses only authenticated-user rows and handles empty histories honestly", async () => {
    const calls: string[] = [];
    const client = mockSupabase({}, calls);
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-06T12:00:00.000Z"));

    const context = await loadIntelligenceContext(
      client,
      "authenticated-user",
      "chat",
    );

    expect(context.profile).toMatchObject({
      ageYears: 31,
      heightCm: 172,
      preferredUnits: "metric",
    });
    expect(context.analytics.training.completedWorkouts).toBe(0);
    expect(context.analytics.nutrition.loggedDays).toBe(0);
    expect(
      context.analytics.nutrition.averageProteinGOnCompleteLoggedDays,
    ).toBeNull();
    expect(context.currentRecordedWeight).toBeNull();
    for (const table of [
      "goals",
      "body_measurements",
      "daily_targets",
      "food_logs",
      "workouts",
    ]) {
      expect(calls).toContain(`${table}.user_id=authenticated-user`);
    }
    expect(calls).toContain("profiles.id=authenticated-user");
    const workoutBounds = getProgressWorkoutUtcBounds(
      "2026-10-08",
      "2026-11-07",
      "UTC",
    );
    expect(calls).toContain(
      `workouts.gte(completed_at=${workoutBounds.start})`,
    );
    expect(calls).toContain(
      `workouts.lt(completed_at=${workoutBounds.end})`,
    );
  });

  it("uses the previous complete local Monday-to-Sunday week for reports", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-01T17:00:00.000Z"));

    const context = await loadIntelligenceContext(
      mockSupabase({
        profiles: {
          age_years: 31,
          height_cm: 172,
          timezone: "Asia/Manila",
          preferred_units: "imperial",
        },
      }),
      "authenticated-user",
      "weekly_report",
    );

    expect(context.period).toMatchObject({
      startDate: "2026-10-26",
      endDate: "2026-11-01",
      timeZone: "Asia/Manila",
    });
    expect(context.analytics.nutrition.periodDays).toBe(7);
  });

  it("prepares bounded 30-day and 90-day analysis windows", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-06T12:00:00.000Z"));

    const thirtyDays = await loadIntelligenceContext(
      mockSupabase(),
      "authenticated-user",
      "chat",
      "30d",
    );
    const ninetyDays = await loadIntelligenceContext(
      mockSupabase(),
      "authenticated-user",
      "chat",
      "90d",
    );

    expect(thirtyDays.analytics.nutrition.periodDays).toBe(30);
    expect(ninetyDays.analytics.nutrition.periodDays).toBe(90);
    expect(ninetyDays.period.startDate).toBe("2026-08-09");
  });

  it("loads workout exercises and sets with ownership filters", async () => {
    const calls: string[] = [];
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-06T12:00:00.000Z"));
    const workout = {
      id: "workout-1",
      user_id: "authenticated-user",
      status: "completed" as const,
      started_at: "2026-11-05T07:00:00.000Z",
      completed_at: "2026-11-05T08:00:00.000Z",
      timezone: "UTC",
    };
    const exercise = {
      id: "exercise-1",
      user_id: "authenticated-user",
      workout_id: "workout-1",
      exercise_library_id: "push-up",
      custom_exercise_id: null,
      exercise_name_snapshot: "Push-up",
      primary_muscle_snapshot: "chest",
      default_measurement_type_snapshot: "bodyweight_reps" as const,
      position: 0,
      created_at: "2026-11-05T07:00:00.000Z",
    };
    const set = {
      id: "set-1",
      user_id: "authenticated-user",
      workout_exercise_id: "exercise-1",
      set_number: 1,
      repetitions: 12,
      load_lb: null,
      set_type: "working" as const,
      completed: true,
      notes: "untrusted notes not selected",
      created_at: "2026-11-05T07:10:00.000Z",
      updated_at: "2026-11-05T07:10:00.000Z",
    };
    const context = await loadIntelligenceContext(
      mockSupabase(
        {
          workouts: [workout],
          workout_exercises: [exercise],
          workout_sets: [set],
        },
        calls,
      ),
      "authenticated-user",
      "chat",
    );

    expect(context.analytics.training.completedWorkouts).toBe(1);
    expect(context.analytics.training.completedSets).toBe(1);
    expect(calls).toContain(
      "workout_exercises.user_id=authenticated-user",
    );
    expect(calls).toContain("workout_sets.user_id=authenticated-user");
  });

  it("identifies estimated food entries separately from recorded nutrition", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-06T12:00:00.000Z"));
    const client = mockSupabase({
      food_logs: [
        foodLog("verified", "usda", "Oats"),
        foodLog("estimate", "ai_estimated", "Oats"),
      ],
    });

    const context = await loadIntelligenceContext(
      client,
      "authenticated-user",
      "nutrition_guidance",
    );

    expect(context.nutritionQuality).toMatchObject({
      foodLogCount: 2,
      estimatedOrConfidenceTaggedLogCount: 1,
      foodLogSources: { usda: 1, ai_estimated: 1 },
      frequentlyLoggedFoods: [
        { name: "Oats", entries: 2, estimatedEntries: 1 },
      ],
    });
    expect(
      context.analytics.nutrition.averageCaloriesOnCompleteLoggedDays,
    ).toBe(600);
  });

  it("uses the latest recorded weight as current context without moving it into the selected period", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-06T12:00:00.000Z"));
    const context = await loadIntelligenceContext(
      mockSupabase({
        body_measurements: [
          {
            id: "older-weight",
            user_id: "authenticated-user",
            check_in_id: null,
            check_in_date: null,
            measurement_type: "weight",
            value: 84,
            unit: "kg",
            measured_at: "2026-01-01T10:00:00.000Z",
          },
        ],
      }),
      "authenticated-user",
      "chat",
      "30d",
    );

    expect(context.currentRecordedWeight).toBe("84 kg");
    expect(context.analytics.body.weightChange).toBeNull();
    expect(context.analytics.body.checkIns).toEqual([]);
  });

  it("degrades gracefully when the profile row is unavailable", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-06T12:00:00.000Z"));

    const context = await loadIntelligenceContext(
      mockSupabase({ profiles: null }),
      "authenticated-user",
      "chat",
    );

    expect(context.profile).toBeNull();
    expect(context.period.timeZone).toBe("UTC");
    expect(context.goal).toBeNull();
  });
});
