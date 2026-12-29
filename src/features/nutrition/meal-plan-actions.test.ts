import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  client: vi.fn(),
  revalidate: vi.fn(),
}));

vi.mock("@/lib/auth/server", () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: mocks.client }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

import { removeMealPlan } from "./meal-plan-actions";

const userId = "00000000-0000-4000-8000-000000000001";
const planId = "00000000-0000-4000-8000-000000000002";

function mockRemoval(data: { id: string } | null, error: { message: string } | null = null) {
  const query = {
    error,
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data, error }),
  };
  const from = vi.fn().mockReturnValue(query);
  mocks.client.mockResolvedValue({ from });
  return { from, query };
}

describe("removeMealPlan", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({ id: userId });
  });

  it("refreshes the planner and summaries after an owned plan is deleted", async () => {
    const { from, query } = mockRemoval({ id: planId });

    expect(await removeMealPlan(planId)).toEqual({ ok: true });
    expect(from).toHaveBeenCalledWith("meal_plans");
    expect(query.delete).toHaveBeenCalledOnce();
    expect(query.eq.mock.calls).toEqual([["id", planId], ["user_id", userId]]);
    expect(query.select).toHaveBeenCalledWith("id");
    expect(mocks.revalidate.mock.calls).toEqual([["/nutrition"], ["/calendar"], ["/"]]);
  });

  it("reports an unavailable plan when the delete matches no rows", async () => {
    mockRemoval(null);

    expect(await removeMealPlan(planId)).toEqual({
      ok: false,
      error: "This plan is no longer available. Refresh the planner.",
    });
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });

  it("reports a database failure without refreshing the planner", async () => {
    mockRemoval(null, { message: "Database unavailable" });

    expect(await removeMealPlan(planId)).toEqual({ ok: false, error: "The plan could not be removed." });
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });
});
