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

import { saveProfileAndGoals } from "@/features/profile/actions";

function validProfileInput() {
  return {
    displayName: "Alex",
    ageYears: "32",
    timezone: "Asia/Manila",
    preferredUnits: "imperial",
    height: "68.9",
    currentWeight: "176.4",
    goalType: "lose",
    targetWeight: "154.3",
    pacePercentPerWeek: "0.5",
    activityLevel: "moderately_active",
    calories: "2200",
    proteinG: "128",
    carbohydratesG: "260",
    fatG: "65",
    targetSource: "manual",
  };
}

describe("saveProfileAndGoals", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthenticatedUser.mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000001",
    });
    mocks.rpc.mockResolvedValue({ error: null });
    mocks.createSupabaseServerClient.mockResolvedValue({
      rpc: mocks.rpc,
    });
  });

  it("saves normalized measurements through the authenticated RPC without a client user id", async () => {
    const result = await saveProfileAndGoals(validProfileInput());

    expect(result).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledOnce();
    const [functionName, args] = mocks.rpc.mock.calls[0] as [
      string,
      Record<string, unknown>,
    ];
    expect(functionName).toBe("save_profile_and_goals");
    expect(args.p_height_cm).toBeCloseTo(175.006, 2);
    expect(args.p_current_weight_kg).toBeCloseTo(80.014, 2);
    expect(args.p_target_weight_kg).toBeCloseTo(70.0, 1);
    expect(args).not.toHaveProperty("user_id");
    expect(args.p_target_source).toBe("manual");
    expect(args.p_target_calories).toBe(2200);
    expect(args.p_target_protein_g).toBe(128);
    expect(args.p_target_carbohydrates_g).toBe(260);
    expect(args.p_target_fat_g).toBe(65);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/");
  });

  it("preserves canonical values when saving an imperial unit-only settings change", async () => {
    const result = await saveProfileAndGoals({
      ...validProfileInput(),
      height: "47.244",
      currentWeight: "176.374",
      targetWeight: "154.326",
    });

    expect(result).toEqual({ ok: true });
    const [, args] = mocks.rpc.mock.calls[0] as [
      string,
      Record<string, unknown>,
    ];
    expect(args.p_preferred_units).toBe("imperial");
    expect(args.p_height_cm).toBe(120);
    expect(args.p_current_weight_kg).toBe(80.002);
    expect(args.p_target_weight_kg).toBe(70.001);
  });

  it("rejects invalid input before making a database request", async () => {
    const result = await saveProfileAndGoals({
      ...validProfileInput(),
      timezone: "Invalid/Timezone",
    });

    expect(result.ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("returns an explicit failure when the RPC cannot save the profile", async () => {
    mocks.rpc.mockResolvedValue({
      error: { code: "P0001", message: "private database detail" },
    });

    const result = await saveProfileAndGoals(validProfileInput());

    expect(result.ok).toBe(false);
    expect(result.error).toContain("migration is applied");
    expect(result.error).not.toContain("private database detail");
  });
});
