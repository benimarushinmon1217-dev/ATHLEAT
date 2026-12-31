import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

import { loadWorkoutSchedule } from "./schedule-data";

function query(result: { data: unknown; error: unknown }) {
  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    gte: vi.fn(() => builder),
    lte: vi.fn(() => builder),
    order: vi.fn(() => builder),
    in: vi.fn(() => builder),
    then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
  };
  return builder;
}

describe("loadWorkoutSchedule", () => {
  it("scopes schedule and linked workouts to the owner and maps their statuses", async () => {
    const scheduleRows = [
      { id: "planned", local_date: "2026-12-06", kind: "workout", routine_id: "r1", routine_name: "Pull", skipped: false, workout_id: null },
      { id: "started", local_date: "2026-12-07", kind: "workout", routine_id: "r1", routine_name: "Pull", skipped: false, workout_id: "w1" },
      { id: "completed", local_date: "2026-12-08", kind: "workout", routine_id: "r1", routine_name: "Pull", skipped: false, workout_id: "w2" },
      { id: "rest", local_date: "2026-12-09", kind: "rest", routine_id: null, routine_name: null, skipped: false, workout_id: null },
    ];
    const scheduleQuery = query({ data: scheduleRows, error: null });
    const workoutsQuery = query({
      data: [{ id: "w1", status: "in_progress" }, { id: "w2", status: "completed" }],
      error: null,
    });
    const from = vi.fn((table: string) => table === "workout_schedule" ? scheduleQuery : workoutsQuery);
    const result = await loadWorkoutSchedule(
      { from } as unknown as SupabaseClient<Database>,
      "verified-owner",
      "2026-12-05",
      "2026-12-11",
      "2026-12-06",
    );

    expect(from.mock.calls).toEqual([["workout_schedule"], ["workouts"]]);
    expect(scheduleQuery.eq).toHaveBeenCalledWith("user_id", "verified-owner");
    expect(scheduleQuery.gte).toHaveBeenCalledWith("local_date", "2026-12-05");
    expect(scheduleQuery.lte).toHaveBeenCalledWith("local_date", "2026-12-11");
    expect(workoutsQuery.eq).toHaveBeenCalledWith("user_id", "verified-owner");
    expect(workoutsQuery.in).toHaveBeenCalledWith("id", ["w1", "w2"]);
    expect(result).toMatchObject({ available: true, entries: [
      { id: "planned", status: "planned" },
      { id: "started", status: "started" },
      { id: "completed", status: "completed" },
      { id: "rest", status: "rest" },
    ] });
  });

  it("returns unavailable when schedule or linked workout reads fail", async () => {
    const scheduleFailure = query({ data: null, error: new Error("private schedule failure") });
    const scheduleClient = { from: vi.fn(() => scheduleFailure) };
    await expect(loadWorkoutSchedule(
      scheduleClient as unknown as SupabaseClient<Database>,
      "owner", "2026-12-05", "2026-12-11", "2026-12-06",
    )).resolves.toEqual({ available: false, entries: [] });
    expect(scheduleClient.from).toHaveBeenCalledOnce();

    const schedule = query({
      data: [{ id: "started", local_date: "2026-12-06", kind: "workout", routine_id: "r1", routine_name: "Pull", skipped: false, workout_id: "w1" }],
      error: null,
    });
    const workouts = query({ data: null, error: new Error("private workout failure") });
    const client = { from: vi.fn((table: string) => table === "workout_schedule" ? schedule : workouts) };
    await expect(loadWorkoutSchedule(
      client as unknown as SupabaseClient<Database>,
      "owner", "2026-12-05", "2026-12-11", "2026-12-06",
    )).resolves.toEqual({ available: false, entries: [] });
  });

  it("does not query workouts when no schedule entry is linked", async () => {
    const schedule = query({ data: [], error: null });
    const from = vi.fn(() => schedule);
    await expect(loadWorkoutSchedule(
      { from } as unknown as SupabaseClient<Database>,
      "owner", "2026-12-05", "2026-12-11", "2026-12-06",
    )).resolves.toEqual({ available: true, entries: [] });
    expect(from).toHaveBeenCalledOnce();
  });
});
