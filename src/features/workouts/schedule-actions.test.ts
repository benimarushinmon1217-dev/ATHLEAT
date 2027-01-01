import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/server", () => ({ getAuthenticatedUser: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));

import { revalidatePath } from "next/cache";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { changeWorkoutSchedule, createWorkoutSchedule, startScheduledWorkout } from "./schedule-actions";

const entryId = "89479749-3421-4f10-a87b-cbac61299816";
const routineId = "f78111cb-15be-4735-95aa-011749294986";

describe("workout schedule actions", () => {
  const profile = { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn() };
  const routines = { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn() };
  const schedule = { insert: vi.fn(), update: vi.fn(), delete: vi.fn(), eq: vi.fn(), is: vi.fn(), select: vi.fn(), maybeSingle: vi.fn() };
  const rpc = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-05T17:00:00Z"));
    vi.mocked(getAuthenticatedUser).mockResolvedValue({ id: "training-owner" } as NonNullable<Awaited<ReturnType<typeof getAuthenticatedUser>>>);
    const from = vi.fn((table: string) => ({ profiles: profile, workout_routines: routines, workout_schedule: schedule })[table as "profiles" | "workout_routines" | "workout_schedule"]);
    vi.mocked(createSupabaseServerClient).mockResolvedValue({ from, rpc } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
    profile.select.mockReturnValue(profile);
    profile.eq.mockReturnValue(profile);
    profile.maybeSingle.mockResolvedValue({ data: { timezone: "Asia/Manila", onboarding_completed_at: "done" }, error: null });
    routines.select.mockReturnValue(routines);
    routines.eq.mockReturnValue(routines);
    routines.maybeSingle.mockResolvedValue({ data: { id: routineId, name: "Pull" }, error: null });
    schedule.insert.mockResolvedValue({ error: null });
    schedule.update.mockReturnValue(schedule);
    schedule.delete.mockReturnValue(schedule);
    schedule.eq.mockReturnValue(schedule);
    schedule.is.mockReturnValue(schedule);
    schedule.select.mockReturnValue(schedule);
    schedule.maybeSingle.mockResolvedValue({ data: { id: entryId }, error: null });
  });
  afterEach(() => vi.useRealTimers());

  it("uses authenticated ownership, server routine names, and weekly local dates", async () => {
    const result = await createWorkoutSchedule({
      kind: "workout", localDate: "2026-12-06", weeks: 2, routineId, userId: "foreign", routineName: "unsafe override",
    });
    expect(result).toEqual({});
    expect(routines.eq.mock.calls).toEqual([["id", routineId], ["user_id", "training-owner"]]);
    expect(schedule.insert).toHaveBeenCalledExactlyOnceWith(["2026-12-06", "2026-12-13"].map((date) => ({
      user_id: "training-owner", local_date: date, kind: "workout", routine_id: routineId, routine_name: "Pull",
    })));
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(revalidatePath).toHaveBeenCalledWith("/calendar");
  });

  it("rejects earlier dates using the profile's local midnight", async () => {
    expect(await createWorkoutSchedule({ kind: "rest", localDate: "2026-12-05", weeks: 1 })).toMatchObject({ error: expect.any(String) });
    expect(schedule.insert).not.toHaveBeenCalled();
  });

  it("reports a calendar conflict without marking a partial series successful", async () => {
    schedule.insert.mockResolvedValue({ error: { code: "23505" } });
    expect(await createWorkoutSchedule({ kind: "rest", localDate: "2026-12-06", weeks: 2 })).toMatchObject({ error: expect.stringContaining("No plans were added") });
    expect(schedule.insert).toHaveBeenCalledOnce();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("only changes an owned plan with no linked workout", async () => {
    expect(await changeWorkoutSchedule({ id: entryId, change: "skip" })).toEqual({});
    expect(schedule.update).toHaveBeenCalledExactlyOnceWith({ skipped: true });
    expect(schedule.eq.mock.calls).toEqual([
      ["kind", "workout"], ["skipped", false], ["id", entryId], ["user_id", "training-owner"],
    ]);
    expect(schedule.is).toHaveBeenCalledExactlyOnceWith("workout_id", null);
  });

  it("restores only a plan still marked skipped in the displayed state", async () => {
    schedule.maybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await changeWorkoutSchedule({ id: entryId, change: "restore" })).toMatchObject({
      error: expect.stringContaining("Refresh the training schedule"),
    });
    expect(schedule.eq.mock.calls).toEqual([
      ["kind", "workout"], ["skipped", true], ["id", entryId], ["user_id", "training-owner"],
    ]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("moves only the owned unscheduled plan from its displayed date", async () => {
    expect(await changeWorkoutSchedule({
      id: entryId,
      change: "move",
      localDate: "2026-12-07",
      previousLocalDate: "2026-12-06",
    })).toEqual({});
    expect(schedule.update).toHaveBeenCalledExactlyOnceWith({ local_date: "2026-12-07" });
    expect(schedule.eq.mock.calls).toEqual([
      ["local_date", "2026-12-06"], ["skipped", false], ["id", entryId], ["user_id", "training-owner"],
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/calendar");
  });

  it("rejects a stale reschedule when the displayed date no longer matches", async () => {
    schedule.maybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await changeWorkoutSchedule({
      id: entryId,
      change: "move",
      localDate: "2026-12-08",
      previousLocalDate: "2026-12-06",
    })).toMatchObject({ error: expect.stringContaining("Refresh the training schedule") });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("removes only the owned plan matching the displayed date, kind, and skip state", async () => {
    expect(await changeWorkoutSchedule({
      id: entryId,
      change: "remove",
      previousLocalDate: "2026-12-06",
      previousKind: "workout",
      previousSkipped: false,
    })).toEqual({});
    expect(schedule.eq.mock.calls).toEqual([
      ["local_date", "2026-12-06"], ["kind", "workout"], ["skipped", false],
      ["id", entryId], ["user_id", "training-owner"],
    ]);
    expect(schedule.is).toHaveBeenCalledExactlyOnceWith("workout_id", null);
  });

  it("rejects stale schedule removal without revalidating pages", async () => {
    schedule.maybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await changeWorkoutSchedule({
      id: entryId,
      change: "remove",
      previousLocalDate: "2026-12-06",
      previousKind: "workout",
      previousSkipped: false,
    })).toMatchObject({ error: expect.stringContaining("Refresh the training schedule") });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("starts via the authenticated transaction and reports an active session conflict", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "23505" } }).mockResolvedValueOnce({ data: entryId, error: null });
    expect(await startScheduledWorkout(entryId)).toMatchObject({ error: expect.stringContaining("current workout") });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(await startScheduledWorkout(entryId)).toEqual({ id: entryId });
    expect(rpc).toHaveBeenLastCalledWith("start_scheduled_workout", { p_id: entryId });
    expect(revalidatePath).toHaveBeenCalledWith("/workouts");
  });

  it("denies signed-out reads of profile data and mutations", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue(null);
    expect(await createWorkoutSchedule({ kind: "rest", localDate: "2026-12-06", weeks: 1 })).toMatchObject({ error: expect.any(String) });
    expect(await startScheduledWorkout(entryId)).toMatchObject({ error: expect.any(String) });
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
  });
});
