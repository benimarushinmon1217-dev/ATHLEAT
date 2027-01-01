import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAuthenticatedUser: vi.fn(),
  createSupabaseServerClient: vi.fn(),
  revalidatePath: vi.fn(),
  insertedWorkout: vi.fn(),
  insertedExercise: vi.fn(),
  updatedSet: vi.fn(),
  insertedSet: vi.fn(),
  deletedSet: vi.fn(),
  deletedExercise: vi.fn(),
  setLookupFilter: vi.fn(),
  workoutExerciseFilter: vi.fn(),
  setFilter: vi.fn(),
  setUpdateResult: vi.fn(),
  setLookupResult: vi.fn(),
  setDeleteResult: vi.fn(),
  workoutMutationResult: vi.fn(),
  workoutLookupResult: vi.fn(),
  setReadResult: vi.fn(),
  updatedWorkout: vi.fn(),
  deletedWorkout: vi.fn(),
  workoutLookupFilter: vi.fn(),
  workoutFilter: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("@/lib/auth/server", () => ({
  getAuthenticatedUser: mocks.getAuthenticatedUser,
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: mocks.createSupabaseServerClient,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

import {
  addWorkoutExercise,
  addWorkoutSet,
  deleteWorkout,
  moveWorkoutExercise,
  renameWorkout,
  saveWorkoutSet,
  startWorkout,
  finishWorkout,
  deleteWorkoutSet,
  removeWorkoutExercise,
} from "@/features/workouts/actions";

const userId = "00000000-0000-4000-8000-000000000001";
const workoutId = "00000000-0000-4000-8000-000000000002";
const exerciseId = "00000000-0000-4000-8000-000000000003";
const setId = "00000000-0000-4000-8000-000000000004";
const setUpdatedAt = "2026-12-05T06:00:00.012345+00:00";

function createSupabaseMock() {
  const profileQuery = {
    select: vi.fn(() => profileQuery),
    eq: vi.fn(() => profileQuery),
    maybeSingle: vi.fn(async () => ({
      data: { timezone: "Asia/Manila", onboarding_completed_at: "done" },
      error: null,
    })),
  };
  const libraryQuery = {
    select: vi.fn(() => libraryQuery),
    eq: vi.fn(() => libraryQuery),
    maybeSingle: vi.fn(async () => ({
      data: {
        id: "00000000-0000-4000-8000-000000000005",
        name: "Barbell bench press",
        primary_muscle: "chest",
        default_measurement_type: "reps_load",
      },
      error: null,
    })),
  };
  const workoutExerciseQuery = {
    select: vi.fn(() => workoutExerciseQuery),
    eq: vi.fn((column, value) => {
      mocks.workoutExerciseFilter(column, value);
      return workoutExerciseQuery;
    }),
    order: vi.fn(() => workoutExerciseQuery),
    limit: vi.fn(async () => ({ data: [], error: null })),
    maybeSingle: vi.fn(async () => ({
      data: { id: exerciseId, workout_id: workoutId },
      error: null,
    })),
    delete: vi.fn(() => {
      mocks.deletedExercise();
      return workoutExerciseQuery;
    }),
    insert: vi.fn((row) => {
      mocks.insertedExercise(row);
      return Promise.resolve({ error: null });
    }),
  };
  const workoutsLookup = {
    select: vi.fn(() => workoutsLookup),
    eq: vi.fn((column, value) => {
      mocks.workoutLookupFilter(column, value);
      return workoutsLookup;
    }),
    maybeSingle: vi.fn(async () => mocks.workoutLookupResult()),
    update: vi.fn((row) => {
      mocks.updatedWorkout(row);
      return workoutMutation;
    }),
    delete: vi.fn(() => {
      mocks.deletedWorkout();
      return workoutMutation;
    }),
    insert: vi.fn((row) => {
      mocks.insertedWorkout(row);
      return {
        select: vi.fn(() => ({
          single: vi.fn(async () => ({
            data: { id: workoutId },
            error: null,
          })),
        })),
      };
    }),
  };
  const workoutMutation = {
    eq: vi.fn((column, value) => {
      mocks.workoutFilter(column, value);
      return workoutMutation;
    }),
    select: vi.fn(() => workoutMutation),
    maybeSingle: vi.fn(async () => mocks.workoutMutationResult()),
  };
  const setLookup = {
    select: vi.fn(() => setLookup),
    eq: vi.fn((column, value) => {
      mocks.setLookupFilter(column, value);
      return setLookup;
    }),
    maybeSingle: vi.fn(async () => mocks.setLookupResult()),
    then: (resolve: (result: unknown) => unknown) =>
      Promise.resolve(mocks.setReadResult()).then(resolve),
  };
  const setDelete = {
    eq: vi.fn((column, value) => {
      mocks.setFilter(column, value);
      return setDelete;
    }),
    select: vi.fn(() => setDelete),
    maybeSingle: vi.fn(async () => mocks.setDeleteResult()),
  };
  const setUpdate = {
    update: vi.fn((row) => {
      mocks.updatedSet(row);
      return setUpdate;
    }),
    eq: vi.fn((column, value) => {
      mocks.setFilter(column, value);
      return setUpdate;
    }),
    select: vi.fn(() => setUpdate),
    maybeSingle: vi.fn(async () => mocks.setUpdateResult()),
    delete: vi.fn(() => {
      mocks.deletedSet();
      return setDelete;
    }),
    insert: vi.fn(async (row) => {
      mocks.insertedSet(row);
      return { error: null };
    }),
  };
  const supabase = {
    rpc: mocks.rpc,
    from: vi.fn((table: string) => {
      if (table === "profiles") return profileQuery;
      if (table === "exercise_library") return libraryQuery;
      if (table === "workout_exercises") return workoutExerciseQuery;
      if (table === "workouts") return workoutsLookup;
      if (table === "workout_sets") {
        return setLookup.select.mock.calls.length ? setUpdate : setLookup;
      }
      return workoutsLookup;
    }),
  };
  return { supabase };
}

describe("workout server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthenticatedUser.mockResolvedValue({ id: userId });
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    mocks.setUpdateResult.mockReturnValue({ data: { id: setId }, error: null });
    mocks.setLookupResult.mockReturnValue({
      data: { id: setId, workout_exercise_id: exerciseId, completed: false, updated_at: setUpdatedAt },
      error: null,
    });
    mocks.setDeleteResult.mockReturnValue({ data: { id: setId }, error: null });
    mocks.workoutMutationResult.mockReturnValue({ data: { id: workoutId }, error: null });
    mocks.workoutLookupResult.mockReturnValue({ data: { id: workoutId }, error: null });
    mocks.setReadResult.mockReturnValue({ data: [], error: null });
    const { supabase } = createSupabaseMock();
    mocks.createSupabaseServerClient.mockResolvedValue(supabase);
  });

  it("adds a selected library exercise with historical name data and server ownership", async () => {
    const result = await addWorkoutExercise({
      workoutId,
      exerciseId: "00000000-0000-4000-8000-000000000005",
      source: "library",
    });
    expect(result).toEqual({ ok: true });
    expect(mocks.insertedExercise).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: userId,
        workout_id: workoutId,
        exercise_library_id: "00000000-0000-4000-8000-000000000005",
        exercise_name_snapshot: "Barbell bench press",
        primary_muscle_snapshot: "chest",
        position: 0,
      }),
    );
  });

  it("starts a session using the authenticated user and saved profile timezone", async () => {
    const result = await startWorkout({
      name: "Upper body",
      user_id: "00000000-0000-4000-8000-000000000099",
    });
    expect(result).toEqual({ ok: true, data: { id: workoutId } });
    expect(mocks.insertedWorkout).toHaveBeenCalledWith({
      user_id: userId,
      name: "Upper body",
      timezone: "Asia/Manila",
    });
  });

  it("finishes an active workout for its authenticated owner and refreshes history", async () => {
    const result = await finishWorkout({ workoutId });

    expect(result).toEqual({ ok: true });
    expect(mocks.updatedWorkout).toHaveBeenCalledWith({ status: "completed" });
    expect(mocks.workoutFilter.mock.calls).toEqual([
      ["id", workoutId],
      ["user_id", userId],
      ["status", "in_progress"],
    ]);
    expect(mocks.revalidatePath.mock.calls.map(([path]) => path)).toEqual([
      "/workouts",
      "/",
      "/progress",
      "/calendar",
    ]);
  });

  it("keeps the completed-set validation message returned by the database", async () => {
    mocks.workoutMutationResult.mockReturnValue({
      data: null,
      error: {
        code: "P0001",
        message: "Complete at least one set before finishing a workout",
      },
    });

    const result = await finishWorkout({ workoutId });

    expect(result).toEqual({
      ok: false,
      error: "Complete at least one set before finishing this workout.",
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("reports a database failure separately from missing completed sets", async () => {
    mocks.workoutMutationResult.mockReturnValue({
      data: null,
      error: { code: "08006", message: "Connection refused" },
    });

    const result = await finishWorkout({ workoutId });

    expect(result).toEqual({
      ok: false,
      error: "The workout could not be finished. Refresh and try again.",
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("reports a missing active workout without implying that its sets are incomplete", async () => {
    mocks.workoutMutationResult.mockReturnValue({ data: null, error: null });

    const result = await finishWorkout({ workoutId });

    expect(result).toEqual({
      ok: false,
      error: "The active workout could not be found. Refresh and try again.",
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("deletes only the displayed version of the owner's active set and refreshes workout history", async () => {
    const result = await deleteWorkoutSet({ id: setId, updatedAt: setUpdatedAt });

    expect(result).toEqual({ ok: true });
    expect(mocks.setLookupFilter.mock.calls).toEqual([
      ["id", setId],
      ["user_id", userId],
    ]);
    expect(mocks.deletedSet).toHaveBeenCalledOnce();
    expect(mocks.setFilter.mock.calls).toEqual([
      ["id", setId],
      ["user_id", userId],
      ["updated_at", setUpdatedAt],
    ]);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/workouts");
  });

  it("asks the user to refresh when the displayed set version no longer matches", async () => {
    const displayedVersion = "2026-12-05T06:00:00+00:00";
    mocks.setDeleteResult.mockReturnValue({ data: null, error: null });

    const result = await deleteWorkoutSet({ id: setId, updatedAt: displayedVersion });

    expect(mocks.setFilter).toHaveBeenCalledWith("updated_at", displayedVersion);
    expect(result).toEqual({
      ok: false,
      error: "This set changed in another session. Refresh the workout and try again.",
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("rejects deletion without the displayed set version", async () => {
    const result = await deleteWorkoutSet({ id: setId });

    expect(result).toMatchObject({ ok: false });
    expect(mocks.deletedSet).not.toHaveBeenCalled();
  });

  it("does not delete or refresh when the requested set is unavailable", async () => {
    mocks.setLookupResult.mockReturnValue({ data: null, error: null });

    const result = await deleteWorkoutSet({ id: setId, updatedAt: setUpdatedAt });

    expect(result).toMatchObject({ ok: false, error: "That set could not be found." });
    expect(mocks.deletedSet).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("does not delete a set after its workout is completed", async () => {
    mocks.workoutLookupResult.mockReturnValue({ data: null, error: null });

    const result = await deleteWorkoutSet({ id: setId, updatedAt: setUpdatedAt });

    expect(result).toMatchObject({
      ok: false,
      error: "Sets can only be changed during an active workout.",
    });
    expect(mocks.workoutLookupFilter.mock.calls).toEqual([
      ["id", workoutId],
      ["user_id", userId],
      ["status", "in_progress"],
    ]);
    expect(mocks.deletedSet).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("removes an exercise only from the owner's active workout", async () => {
    const result = await removeWorkoutExercise({ workoutId, workoutExerciseId: exerciseId });

    expect(result).toEqual({ ok: true });
    expect(mocks.workoutLookupFilter.mock.calls).toEqual([
      ["id", workoutId],
      ["user_id", userId],
      ["status", "in_progress"],
    ]);
    expect(mocks.deletedExercise).toHaveBeenCalledOnce();
    expect(mocks.workoutExerciseFilter.mock.calls).toEqual([
      ["id", exerciseId],
      ["workout_id", workoutId],
      ["user_id", userId],
    ]);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/workouts");
  });

  it("stores a newly entered 100 lbs as 100 lbs", async () => {
    const result = await saveWorkoutSet({
      id: setId,
      updatedAt: setUpdatedAt,
      repetitions: "10",
      load: "100",
      unit: "lb",
      setType: "working",
      notes: "",
      completed: true,
    });
    expect(result).toEqual({ ok: true, data: { newlyCompleted: true } });
    expect(mocks.updatedSet).toHaveBeenCalledWith({
      repetitions: 10,
      load_lb: 100,
      set_type: "working",
      notes: "",
      completed: true,
    });
  });

  it("does not edit a set after its workout is completed", async () => {
    mocks.workoutLookupResult.mockReturnValue({ data: null, error: null });

    const result = await saveWorkoutSet({
      id: setId,
      updatedAt: setUpdatedAt,
      repetitions: "10",
      load: "100",
      unit: "lb",
      setType: "working",
      notes: "",
      completed: true,
    });

    expect(result).toMatchObject({
      ok: false,
      error: "Sets can only be changed during an active workout.",
    });
    expect(mocks.updatedSet).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("converts metric input to canonical pounds before saving a set", async () => {
    const result = await saveWorkoutSet({
      id: setId,
      updatedAt: setUpdatedAt,
      repetitions: "10",
      load: "100",
      unit: "kg",
      setType: "working",
      notes: "",
      completed: true,
    });
    expect(result).toEqual({ ok: true, data: { newlyCompleted: true } });
    expect(mocks.updatedSet).toHaveBeenCalledWith({
      repetitions: 10,
      load_lb: 220.462,
      set_type: "working",
      notes: "",
      completed: true,
    });
  });

  it("keeps canonical pounds unchanged when a completion payload omits load", async () => {
    const result = await saveWorkoutSet({
      id: setId,
      updatedAt: setUpdatedAt,
      repetitions: "8",
      unit: "kg",
      setType: "working",
      completed: true,
    });
    expect(result).toEqual({ ok: true, data: { newlyCompleted: true } });
    expect(mocks.updatedSet.mock.calls[0][0]).not.toHaveProperty("load_lb");
    expect(mocks.setFilter).toHaveBeenCalledWith("updated_at", setUpdatedAt);
  });

  it("rejects a set update without its displayed version before authentication or database access", async () => {
    mocks.getAuthenticatedUser.mockClear();
    mocks.createSupabaseServerClient.mockClear();

    const result = await saveWorkoutSet({
      id: setId,
      repetitions: "8",
      load: "100",
      unit: "lb",
      setType: "working",
      completed: true,
    });

    expect(result).toMatchObject({ ok: false });
    expect(mocks.getAuthenticatedUser).not.toHaveBeenCalled();
    expect(mocks.createSupabaseServerClient).not.toHaveBeenCalled();
  });

  it("returns a conflict if a stale version did not update a row", async () => {
    mocks.setUpdateResult.mockReturnValue({ data: null, error: null });
    const result = await saveWorkoutSet({
      id: setId, updatedAt: "2026-12-05T05:00:00+00:00", repetitions: "8",
      load: "", unit: "lb", setType: "working", completed: true,
    });
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining("changed in another session") });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("duplicates the saved values as a new set on the requested exercise", async () => {
    mocks.setReadResult.mockReturnValue({
      data: [{ id: setId, set_number: 4, repetitions: 12, load_lb: 123.456, set_type: "warm_up", completed: true, notes: "old" }],
      error: null,
    });
    expect(await addWorkoutSet({ workoutExerciseId: exerciseId, copySetId: setId })).toEqual({ ok: true });
    expect(mocks.insertedSet).toHaveBeenCalledWith({
      workout_exercise_id: exerciseId, user_id: userId, set_number: 5,
      repetitions: 12, load_lb: 123.456, set_type: "warm_up",
    });
  });

  it("refuses to copy a set outside the owned exercise", async () => {
    expect(await addWorkoutSet({ workoutExerciseId: exerciseId, copySetId: setId })).toMatchObject({ ok: false });
    expect(mocks.insertedSet).not.toHaveBeenCalled();
  });

  it("scopes workout renaming to the signed-in user", async () => {
    const renamed = await renameWorkout({
      workoutId,
      updatedAt: "2026-12-05T06:00:00.012345+00:00",
      name: "Lower body",
    });

    expect(renamed).toEqual({ ok: true });
    expect(mocks.updatedWorkout).toHaveBeenCalledWith({ name: "Lower body" });
    expect(mocks.workoutFilter).toHaveBeenCalledWith("id", workoutId);
    expect(mocks.workoutFilter).toHaveBeenCalledWith("user_id", userId);
    expect(mocks.workoutFilter).toHaveBeenCalledWith("updated_at", "2026-12-05T06:00:00.012345+00:00");
  });

  it("rejects a stale workout rename without revalidating history", async () => {
    mocks.workoutMutationResult.mockReturnValue({ data: null, error: null });
    expect(await renameWorkout({
      workoutId, updatedAt: "2026-12-05T05:00:00+00:00", name: "Old name",
    })).toEqual({
      ok: false, error: "This workout changed in another session. Refresh and try again.",
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it.each(["in_progress", "completed"])("deletes only an owned workout with status %s", async (expectedStatus) => {
    expect(await deleteWorkout({ workoutId, expectedStatus })).toEqual({ ok: true });
    expect(mocks.deletedWorkout).toHaveBeenCalledOnce();
    expect(mocks.workoutFilter).toHaveBeenCalledWith("id", workoutId);
    expect(mocks.workoutFilter).toHaveBeenCalledWith("user_id", userId);
    expect(mocks.workoutFilter).toHaveBeenCalledWith("status", expectedStatus);
  });

  it("asks the user to refresh when a stale discard matches no workout", async () => {
    mocks.workoutMutationResult.mockReturnValue({ data: null, error: null });
    expect(await deleteWorkout({ workoutId, expectedStatus: "in_progress" })).toEqual({
      ok: false,
      error: "This workout may have changed. Refresh and try again.",
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("rejects a workout deletion without the displayed status", async () => {
    expect(await deleteWorkout({ workoutId })).toMatchObject({ ok: false });
    expect(mocks.deletedWorkout).not.toHaveBeenCalled();
  });

  it("persists an owned exercise move through the RPC and revalidates history", async () => {
    const result = await moveWorkoutExercise({
      workoutId,
      workoutExerciseId: exerciseId,
      direction: -1,
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledWith("move_workout_exercise", {
      p_workout_id: workoutId,
      p_exercise_id: exerciseId,
      p_direction: -1,
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/workouts");
  });

  it("surfaces reorder RPC failures without claiming persistence", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: "RPC failed" },
    });

    const result = await moveWorkoutExercise({
      workoutId,
      workoutExerciseId: exerciseId,
      direction: 1,
    });

    expect(result).toMatchObject({
      ok: false,
      error: "The exercise could not be reordered.",
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalledWith("/workouts");
  });
});
