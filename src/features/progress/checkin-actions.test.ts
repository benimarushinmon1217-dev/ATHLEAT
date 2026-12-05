import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAuthenticatedUser: vi.fn(),
  createSupabaseServerClient: vi.fn(),
  rpc: vi.fn(),
  revalidatePath: vi.fn(),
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
  deleteBodyProgressCheckin,
  saveBodyProgressCheckin,
} from "@/features/progress/checkin-actions";

const userId = "00000000-0000-4000-8000-000000000001";
const checkInId = "00000000-0000-4000-8000-000000000002";

function validInput() {
  return {
    date: "2020-03-08",
    weight: "100",
    waist: "",
    bodyFat: "",
    notes: "",
  };
}

describe("body progress check-in actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthenticatedUser.mockResolvedValue({ id: userId });
    mocks.rpc.mockResolvedValue({
      data: checkInId,
      error: null,
    });
    const builder = {
      select: vi.fn(() => builder),
      eq: vi.fn(() => builder),
      maybeSingle: vi.fn(async () => ({
        data: { timezone: "UTC", preferred_units: "metric" },
        error: null,
      })),
    };
    mocks.createSupabaseServerClient.mockResolvedValue({
      from: vi.fn(() => builder),
      rpc: mocks.rpc,
    });
  });

  it("creates a check-in using canonical kg without accepting a client user id", async () => {
    const result = await saveBodyProgressCheckin(validInput());

    expect(result).toEqual({ ok: true, data: { id: checkInId } });
    expect(mocks.rpc).toHaveBeenCalledWith(
      "create_body_progress_checkin",
      expect.objectContaining({
        p_local_date: "2020-03-08",
        p_weight_kg: 100,
        p_waist_cm: null,
        p_body_fat_percent: null,
      }),
    );
    expect(mocks.rpc.mock.calls[0]?.[1]).not.toHaveProperty("user_id");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/progress");
  });

  it("converts the saved imperial preference to canonical kg before RPC persistence", async () => {
    const client = await mocks.createSupabaseServerClient();
    const builder = client.from();
    builder.maybeSingle.mockResolvedValue({
      data: { timezone: "UTC", preferred_units: "imperial" },
      error: null,
    });

    const result = await saveBodyProgressCheckin(validInput());

    expect(result.ok).toBe(true);
    expect(mocks.rpc.mock.calls[0]?.[1].p_weight_kg).toBeCloseTo(45.359, 3);
  });

  it("converts imperial waist inches to canonical centimeters before persistence", async () => {
    const client = await mocks.createSupabaseServerClient();
    const builder = client.from();
    builder.maybeSingle.mockResolvedValue({
      data: { timezone: "UTC", preferred_units: "imperial" },
      error: null,
    });

    const result = await saveBodyProgressCheckin({
      ...validInput(),
      weight: "220",
      waist: "39.37",
    });

    expect(result.ok).toBe(true);
    expect(mocks.rpc.mock.calls[0]?.[1].p_waist_cm).toBeCloseTo(100, 2);
  });

  it("updates a check-in by ID and maps duplicate dates to a safe message", async () => {
    mocks.rpc.mockResolvedValue({
      data: undefined,
      error: { code: "23505", message: "private database detail" },
    });
    const result = await saveBodyProgressCheckin(validInput(), checkInId);

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("Expected duplicate check-in to fail.");
    expect(result.error).toContain("already exists");
    expect(result.error).not.toContain("private database detail");
    expect(mocks.rpc).toHaveBeenCalledWith(
      "update_body_progress_checkin",
      expect.objectContaining({ p_check_in_id: checkInId, p_weight_kg: 100 }),
    );
  });

  it("updates an existing check-in using its ID and the user's timezone", async () => {
    mocks.rpc.mockResolvedValue({ data: undefined, error: null });
    const result = await saveBodyProgressCheckin(validInput(), checkInId);

    expect(result).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledWith(
      "update_body_progress_checkin",
      expect.objectContaining({
        p_check_in_id: checkInId,
        p_timezone: "UTC",
        p_local_date: "2020-03-08",
      }),
    );
  });

  it("deletes only through the authenticated check-in RPC", async () => {
    mocks.rpc.mockResolvedValue({ data: undefined, error: null });
    const result = await deleteBodyProgressCheckin({ checkInId });

    expect(result).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledWith(
      "delete_body_progress_checkin",
      { p_check_in_id: checkInId },
    );
  });

  it("reports RPC failures without exposing database error details", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "P0001", message: "private database detail" },
    });

    const result = await saveBodyProgressCheckin(validInput());

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("Expected RPC failure.");
    expect(result.error).toContain("could not be saved");
    expect(result.error).not.toContain("private database detail");
  });

  it("rejects unauthenticated writes and invalid check-in values", async () => {
    mocks.getAuthenticatedUser.mockResolvedValue(null);
    expect((await saveBodyProgressCheckin(validInput())).ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();

    mocks.getAuthenticatedUser.mockResolvedValue({ id: userId });
    expect(
      (await saveBodyProgressCheckin({ ...validInput(), weight: "" })).ok,
    ).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
