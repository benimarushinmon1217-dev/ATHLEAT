import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/server", () => ({ getAuthenticatedUser: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));

import { revalidatePath } from "next/cache";

import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deleteWorkoutRoutine, saveWorkoutRoutine, startWorkoutRoutine } from "./routine-actions";
import { workoutRoutineSchema, workoutTemplates } from "./routine-schema";
import {
  getRoutineLoadInput,
  routineLoadInputToPounds,
} from "./routine-form";

const routineId = "91d7ab75-020b-457c-b887-7d7576f35b9d";
const exerciseId = "9fbca729-354e-4cc3-bbf0-93ea1f41a742";
const input = {
  name: " Bench day ",
  unit: "kg",
  exercises: [{ source: "library", exerciseId, setCount: 3, repetitions: 5, load: 50, restSeconds: 120 }],
};

describe("workout routine", () => {
  const rpc = vi.fn();
  const from = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getAuthenticatedUser).mockResolvedValue({ id: "owner" } as NonNullable<Awaited<ReturnType<typeof getAuthenticatedUser>>>);
    vi.mocked(createSupabaseServerClient).mockResolvedValue({ rpc, from } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
    rpc.mockResolvedValue({ data: routineId, error: null });
  });

  it("validates bounds and rejects duplicate exercise references", () => {
    expect(workoutRoutineSchema.safeParse({ ...input, exercises: [...input.exercises, ...input.exercises] }).success).toBe(false);
    expect(workoutRoutineSchema.safeParse({
      ...input,
      exercises: [{ ...input.exercises[0], setCount: 16 }],
    }).success).toBe(true);
    expect(workoutRoutineSchema.safeParse({
      ...input,
      exercises: [{ ...input.exercises[0], setCount: 17 }],
    }).success).toBe(false);
    expect(workoutRoutineSchema.safeParse({
      ...input,
      exercises: [{ ...input.exercises[0], restSeconds: 601 }],
    }).success).toBe(false);
    expect(workoutRoutineSchema.safeParse({
      ...input,
      unit: "lb",
      exercises: [{ ...input.exercises[0], load: 22046.226 }],
    }).success).toBe(true);
    expect(workoutRoutineSchema.safeParse({
      ...input,
      exercises: [{ ...input.exercises[0], load: 10000.001 }],
    }).success).toBe(false);
    expect(workoutTemplates).toHaveLength(6);
  });

  it("saves canonical load and routine defaults through a single RPC", async () => {
    expect(await saveWorkoutRoutine(input)).toEqual({ id: routineId });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("save_workout_routine", {
      p_id: null, p_name: "Bench day",
      p_exercises: [{ libraryId: exerciseId, customId: null, setCount: 3, repetitions: 5, loadLb: 110.231, restSeconds: 120 }],
      p_expected_updated_at: null,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/workouts");
  });

  it("preserves a saved fractional pound load when an unchanged routine is reopened in kg", async () => {
    const loadLb = 123.456;
    const loadKg = getRoutineLoadInput(loadLb, "kg");
    const loadPounds = routineLoadInputToPounds(loadKg, "kg");
    await saveWorkoutRoutine({
      ...input,
      id: routineId,
      expectedUpdatedAt: "2026-12-05T06:00:00.012345+00:00",
      unit: "lb",
      exercises: [{ ...input.exercises[0], load: loadPounds }],
    });

    expect(rpc).toHaveBeenCalledWith(
      "save_workout_routine",
      expect.objectContaining({
        p_id: routineId,
        p_expected_updated_at: "2026-12-05T06:00:00.012345+00:00",
        p_exercises: [expect.objectContaining({ loadLb })],
      }),
    );
  });

  it("preserves an explicitly empty load and custom reference while editing", async () => {
    await saveWorkoutRoutine({ ...input, id: routineId, expectedUpdatedAt: "2026-12-05T06:00:00.012345+00:00", exercises: [{ ...input.exercises[0], load: null, source: "custom" }] });
    expect(rpc).toHaveBeenCalledWith("save_workout_routine", {
      p_id: routineId, p_name: "Bench day",
      p_exercises: [{ libraryId: null, customId: exerciseId, setCount: 3, repetitions: 5, loadLb: null, restSeconds: 120 }],
      p_expected_updated_at: "2026-12-05T06:00:00.012345+00:00",
    });
  });

  it("rejects edits without a displayed version before database access", async () => {
    expect(await saveWorkoutRoutine({ ...input, id: routineId })).toMatchObject({ error: expect.any(String) });
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
  });

  it("reports stale routine edits as a conflict without refreshing pages", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "40001" } });
    const result = await saveWorkoutRoutine({
      ...input,
      id: routineId,
      expectedUpdatedAt: "2026-12-05T06:00:00.012345+00:00",
    });

    expect(result).toEqual({ error: "This routine changed in another session. Refresh and try again." });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("does not call the database for signed-out or malformed requests", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue(null);
    expect(await saveWorkoutRoutine(input)).toMatchObject({ error: expect.any(String) });
    expect(await startWorkoutRoutine(routineId)).toMatchObject({ error: expect.any(String) });
    expect(await deleteWorkoutRoutine("bad")).toMatchObject({ error: expect.any(String) });
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
  });

  it("reports the single-active-session guard and refreshes both pages after success", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "23505" } });
    expect(await startWorkoutRoutine(routineId)).toMatchObject({ error: expect.stringContaining("current workout") });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(await startWorkoutRoutine(routineId)).toEqual({ id: routineId });
    expect(rpc).toHaveBeenCalledWith("start_workout_routine", { p_id: routineId });
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(revalidatePath).toHaveBeenCalledWith("/workouts");
  });

  it("scopes deletion by authenticated user and reports an unavailable routine", async () => {
    const query = { delete: vi.fn(), eq: vi.fn(), select: vi.fn(), maybeSingle: vi.fn() };
    query.delete.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.select.mockReturnValue(query);
    query.maybeSingle.mockResolvedValue({ data: null, error: null });
    from.mockReturnValue(query);
    expect(await deleteWorkoutRoutine({ id: routineId, expectedUpdatedAt: "2026-12-05T06:00:00.012345+00:00" })).toMatchObject({ error: expect.any(String) });
    expect(query.eq.mock.calls).toEqual([
      ["id", routineId], ["user_id", "owner"], ["updated_at", "2026-12-05T06:00:00.012345+00:00"],
    ]);
  });

  it("rejects a stale routine deletion and does not refresh pages", async () => {
    const query = { delete: vi.fn(), eq: vi.fn(), select: vi.fn(), maybeSingle: vi.fn() };
    query.delete.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.select.mockReturnValue(query);
    query.maybeSingle.mockResolvedValue({ data: null, error: null });
    from.mockReturnValue(query);
    expect(await deleteWorkoutRoutine({ id: routineId, expectedUpdatedAt: "2026-12-05T05:00:00+00:00" })).toEqual({
      error: "This routine changed in another session. Refresh and try again.",
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("rejects deletion without a displayed version before database access", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({ id: "owner" } as NonNullable<Awaited<ReturnType<typeof getAuthenticatedUser>>>);
    expect(await deleteWorkoutRoutine(routineId)).toMatchObject({ error: expect.any(String) });
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
  });
});
