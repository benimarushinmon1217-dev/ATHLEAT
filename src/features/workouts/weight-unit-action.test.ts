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

import { saveTrainingWeightUnit } from "@/features/workouts/actions";

const userId = "00000000-0000-4000-8000-000000000001";

function createSupabaseMock() {
  const rows: Record<string, unknown> = {
    profiles: {
      display_name: "Athlete",
      age_years: 30,
      height_cm: 175,
      timezone: "Asia/Manila",
      onboarding_completed_at: "2026-01-01T00:00:00Z",
    },
    goals: {
      goal_type: "maintain",
      current_weight_kg: 80,
      target_weight_kg: 80,
      goal_pace_kg_per_week: 0,
      activity_level: "moderately_active",
    },
    daily_targets: {
      calories: 2200,
      protein_g: 120,
      carbohydrates_g: 250,
      fat_g: 70,
      source: "manual",
      calculation_method: "test-formula",
      calculation_inputs: { preserved: true },
    },
    body_measurements: { value: 80 },
  };
  const query = (table: string) => {
    const builder = {
      select: vi.fn(() => builder),
      eq: vi.fn(() => builder),
      is: vi.fn(() => builder),
      order: vi.fn(() => builder),
      limit: vi.fn(() => builder),
      maybeSingle: vi.fn(async () => ({ data: rows[table], error: null })),
    };
    return builder;
  };
  return {
    from: vi.fn((table: string) => query(table)),
    rpc: mocks.rpc,
  };
}

describe("Training unit preference action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthenticatedUser.mockResolvedValue({ id: userId });
    mocks.rpc.mockResolvedValue({ error: null });
    mocks.createSupabaseServerClient.mockResolvedValue(createSupabaseMock());
  });

  it.each([
    ["metric", "kg"],
    ["imperial", "lb"],
  ] as const)("persists %s and returns %s without changing workout loads", async (preference, unit) => {
    const result = await saveTrainingWeightUnit(preference);

    expect(result).toEqual({ ok: true, data: { weightUnit: unit } });
    expect(mocks.rpc).toHaveBeenCalledWith(
      "save_profile_and_goals",
      expect.objectContaining({
        p_preferred_units: preference,
        p_calculation_inputs: { preserved: true },
      }),
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/workouts");
  });

  it("reports failed preference updates and does not report success", async () => {
    mocks.rpc.mockResolvedValue({
      error: { code: "42501", message: "private database error" },
    });

    const result = await saveTrainingWeightUnit("metric");

    expect(result).toEqual({
      ok: false,
      error: "Your Training unit preference could not be saved.",
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("rejects invalid units and unauthenticated requests", async () => {
    expect(await saveTrainingWeightUnit("stones")).toMatchObject({
      ok: false,
    });
    expect(mocks.createSupabaseServerClient).not.toHaveBeenCalled();

    mocks.getAuthenticatedUser.mockResolvedValue(null);
    expect(await saveTrainingWeightUnit("imperial")).toMatchObject({
      ok: false,
      error: "Your session expired. Sign in and try again.",
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
