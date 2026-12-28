import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import { loadProgressData } from "@/features/progress/data";
import { getCompletedReportBounds } from "@/domain/progress/period-report";
import { addCalendarDays, getLocalDateForTimeZone } from "@/lib/dates/local-date";
import type { Database } from "@/types/database";

describe("Progress data access", () => {
  it("scopes every user-owned analytics query to the authenticated user", async () => {
    const calls: string[] = [];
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
          gte: vi.fn(() => builder),
          lt: vi.fn(() => builder),
          or: vi.fn(() => builder),
          order: vi.fn(() => builder),
          limit: vi.fn(() => builder),
          in: vi.fn(() => builder),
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
});
