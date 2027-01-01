import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

import { loadWorkoutRoutines } from "./routine-data";

function query(result: { data: unknown; error: unknown }) {
  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    in: vi.fn(() => builder),
    order: vi.fn(() => builder),
    limit: vi.fn(() => builder),
    then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
  };
  return builder;
}

describe("loadWorkoutRoutines", () => {
  it("scopes routines and exercises to the owner and associates exercises by routine", async () => {
    const routineRows = [
      { id: "routine-a", name: "Upper", updated_at: "2026-12-05T06:00:00.012345+00:00" },
      { id: "routine-b", name: "Lower", updated_at: "2026-12-05T05:00:00.012345+00:00" },
    ];
    const exerciseRows = [
      { id: "exercise-a", routine_id: "routine-a", user_id: "owner", position: 0 },
      { id: "exercise-b", routine_id: "routine-b", user_id: "owner", position: 1 },
    ];
    const routineQuery = query({ data: routineRows, error: null });
    const exerciseQuery = query({ data: exerciseRows, error: null });
    const from = vi.fn((table: string) => table === "workout_routines" ? routineQuery : exerciseQuery);

    const result = await loadWorkoutRoutines(
      { from } as unknown as SupabaseClient<Database>,
      "verified-owner",
    );

    expect(from.mock.calls).toEqual([["workout_routines"], ["workout_routine_exercises"]]);
    expect(routineQuery.select).toHaveBeenCalledWith("id,name,updated_at");
    expect(routineQuery.eq).toHaveBeenCalledWith("user_id", "verified-owner");
    expect(routineQuery.order).toHaveBeenCalledWith("updated_at", { ascending: false });
    expect(routineQuery.limit).toHaveBeenCalledWith(50);
    expect(exerciseQuery.eq).toHaveBeenCalledWith("user_id", "verified-owner");
    expect(exerciseQuery.in).toHaveBeenCalledWith("routine_id", ["routine-a", "routine-b"]);
    expect(result).toEqual({
      available: true,
      routines: [
        { ...routineRows[0], exercises: [exerciseRows[0]] },
        { ...routineRows[1], exercises: [exerciseRows[1]] },
      ],
    });
  });

  it("treats an empty routine list as available without reading exercises", async () => {
    const routineQuery = query({ data: [], error: null });
    const from = vi.fn(() => routineQuery);

    await expect(loadWorkoutRoutines(
      { from } as unknown as SupabaseClient<Database>,
      "owner",
    )).resolves.toEqual({ routines: [], available: true });
    expect(from).toHaveBeenCalledOnce();
  });

  it("fails closed when either owner-scoped read returns an error", async () => {
    const routinesFailure = query({ data: null, error: new Error("private routine failure") });
    const firstClient = { from: vi.fn(() => routinesFailure) };
    await expect(loadWorkoutRoutines(
      firstClient as unknown as SupabaseClient<Database>,
      "owner",
    )).resolves.toEqual({ routines: [], available: false });

    const routineQuery = query({ data: [{ id: "routine-a", name: "Upper" }], error: null });
    const exerciseFailure = query({ data: null, error: new Error("private exercise failure") });
    const secondClient = {
      from: vi.fn((table: string) => table === "workout_routines" ? routineQuery : exerciseFailure),
    };
    await expect(loadWorkoutRoutines(
      secondClient as unknown as SupabaseClient<Database>,
      "owner",
    )).resolves.toEqual({ routines: [], available: false });
  });
});
