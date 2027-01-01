import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  client: vi.fn(),
  rpc: vi.fn(),
  revalidate: vi.fn(),
}));

vi.mock("@/lib/auth/server", () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: mocks.client }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

import { copyMealPlanDay, copyMealPlanWeek } from "./meal-plan-actions";
import { getCopyWeekLimits, getMealPlanWeek } from "./meal-plan-week";

const dates = { sourceDate: "2026-12-04", targetDate: "2026-12-06" };

describe("meal plan day copy", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({ id: "meal-plan-owner" });
    mocks.client.mockResolvedValue({ rpc: mocks.rpc });
  });

  it("requests one database operation and refreshes every planned-meal view", async () => {
    mocks.rpc.mockResolvedValue({ data: 2, error: null });
    expect(await copyMealPlanDay({ ...dates, userId: "another-account" })).toEqual({ ok: true, data: 2 });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("copy_meal_plans", {
      p_source_date: dates.sourceDate, p_target_date: dates.targetDate,
    });
    expect(mocks.revalidate.mock.calls).toEqual([["/nutrition"], ["/calendar"], ["/"]]);
  });

  it("returns an unchanged result when nothing new is added", async () => {
    mocks.rpc.mockResolvedValue({ data: 0, error: null });
    expect(await copyMealPlanDay(dates)).toEqual({ ok: true, data: 0 });
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });

  it("rejects same-day or malformed dates and requires a session", async () => {
    expect(await copyMealPlanDay({ ...dates, targetDate: dates.sourceDate })).toMatchObject({ ok: false });
    expect(await copyMealPlanDay({ ...dates, sourceDate: "2026-02-30" })).toMatchObject({ ok: false });
    expect(mocks.auth).not.toHaveBeenCalled();
    mocks.auth.mockResolvedValue(null);
    expect(await copyMealPlanDay(dates)).toMatchObject({ ok: false });
    expect(mocks.client).not.toHaveBeenCalled();
  });

  it("returns a bounded-date message for the database timezone validation", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "22023" } });
    expect(await copyMealPlanDay(dates)).toEqual({
      ok: false, error: "Choose a destination from today through the next 365 days.",
    });
  });

  it("copies Monday to Sunday with a single authenticated RPC and refreshes the linked views", async () => {
    mocks.rpc.mockResolvedValue({ data: 4, error: null });
    expect(await copyMealPlanWeek({ sourceDate: "2026-12-05", targetDate: "2026-12-09" }))
      .toEqual({ ok: true, data: 4 });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("copy_meal_plan_week", {
      p_source_week_start: "2026-11-30", p_target_week_start: "2026-12-07",
    });
    expect(mocks.revalidate.mock.calls).toEqual([["/nutrition"], ["/calendar"], ["/"]]);
  });

  it("rejects distinct dates in the same week before calling the server", async () => {
    expect(await copyMealPlanWeek({ sourceDate: "2026-12-05", targetDate: "2026-12-06" }))
      .toMatchObject({ ok: false });
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejects impossible calendar dates before authentication or database access", async () => {
    expect(await copyMealPlanWeek({ sourceDate: "2026-02-30", targetDate: "2026-03-09" }))
      .toMatchObject({ ok: false });
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.client).not.toHaveBeenCalled();
  });
});

describe("meal plan weeks", () => {
  it("keeps each local day in a fixed Monday–Sunday window across a year boundary", () => {
    expect(getMealPlanWeek("2027-01-01")).toEqual([
      "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31",
      "2027-01-01", "2027-01-02", "2027-01-03",
    ]);
  });

  it("only offers complete future destination weeks", () => {
    expect(getCopyWeekLimits("2026-12-05", "2026-11-30")).toEqual({
      earliest: "2026-12-07", latest: "2027-12-05", suggested: "2026-12-07",
    });
    expect(getCopyWeekLimits("2026-12-07", "2026-11-30").earliest).toBe("2026-12-07");
  });
});

describe("copy migration contract", () => {
  it("copies owner snapshots inside the planning table and deduplicates concurrent retries", () => {
    const sql = readFileSync(
      new URL("../../../supabase/migrations/20261205017000_copy_meal_plans.sql", import.meta.url),
      "utf8",
    );
    expect(sql).toMatch(/create function public\.copy_meal_plans[\s\S]*?security invoker\s+set search_path = ''/);
    expect(sql).toContain("v_user_id uuid := auth.uid()");
    expect(sql).toContain("if v_user_id is null then");
    expect(sql).toContain("source.user_id = v_user_id and source.planned_date = p_source_date");
    expect(sql).toContain("source.planned_servings, source.ingredients, source.id");
    expect(sql).toContain("create unique index meal_plans_copy_identity_idx");
    expect(sql).toMatch(/on conflict \(user_id, planned_date, copied_from_plan_id\)\s+where copied_from_plan_id is not null do nothing/);
    expect(sql).toContain("revoke all on function public.copy_meal_plans(date, date) from public, anon, authenticated");
    expect(sql).toContain("grant execute on function public.copy_meal_plans(date, date) to authenticated");
    expect(sql).not.toContain("food_logs");
  });

  it("reuses the owner-aware atomic day copy for all seven aligned days", () => {
    const sql = readFileSync(
      new URL("../../../supabase/migrations/20261205020000_copy_meal_plan_week.sql", import.meta.url),
      "utf8",
    );
    expect(sql).toMatch(/create function public\.copy_meal_plan_week[\s\S]*?security invoker\s+set search_path = ''/);
    expect(sql).toContain("v_user_id uuid := auth.uid()");
    expect(sql).toContain("if v_user_id is null then");
    expect(sql).toContain("for day_offset in 0..6 loop");
    expect(sql).toContain("p_source_week_start + day_offset");
    expect(sql).toContain("p_target_week_start + day_offset");
    expect(sql).toContain("p_target_week_start + 6 > v_today + 365");
    expect(sql).toContain("revoke all on function public.copy_meal_plan_week(date, date) from public, anon, authenticated");
    expect(sql).toContain("grant execute on function public.copy_meal_plan_week(date, date) to authenticated");
    expect(sql).not.toContain("food_logs");
  });
});
