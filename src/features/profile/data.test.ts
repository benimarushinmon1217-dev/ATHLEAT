import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  loadDailyTargetHistory,
  loadDailyTargetsForDate,
  loadProfileWizardData,
} from "@/features/profile/data";
import type { Database } from "@/types/database";

const activeTarget = {
  id: "00000000-0000-4000-8000-000000000003",
  user_id: "00000000-0000-4000-8000-000000000001",
  calories: 1900,
  protein_g: 135,
  carbohydrates_g: 240,
  fat_g: 60,
  source: "manual" as const,
  calculation_method: "athleat-average-mifflin-v1",
  calculation_inputs: {},
  effective_from: "2026-11-06T10:00:00Z",
  effective_to: null,
  created_at: "2026-11-06T10:00:00Z",
};

function createQuery(data: unknown, calls: string[]) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn((column: string, value: string) => {
      calls.push(`eq:${column}:${value}`);
      return query;
    }),
    is: vi.fn((column: string, value: null) => {
      calls.push(`is:${column}:${value}`);
      return query;
    }),
    order: vi.fn((column: string, options: { ascending: boolean }) => {
      calls.push(`order:${column}:${options.ascending}`);
      return query;
    }),
    limit: vi.fn((count: number) => {
      calls.push(`limit:${count}`);
      return query;
    }),
    maybeSingle: vi.fn(async () => ({ data, error: null })),
  };
  return query;
}

describe("loadProfileWizardData nutrition targets", () => {
  it("loads only the owner's latest target versions in stable order", async () => {
    const calls: string[] = [];
    const query = createQuery([activeTarget], calls);
    const supabase = { from: vi.fn(() => query) } as unknown as SupabaseClient<Database>;
    await loadDailyTargetHistory(supabase, activeTarget.user_id);
    expect(supabase.from).toHaveBeenCalledWith("daily_targets");
    expect(calls).toEqual([
      `eq:user_id:${activeTarget.user_id}`, "order:effective_from:false", "order:id:false", "limit:20",
    ]);
  });
  it("uses the active saved target values without substituting defaults", async () => {
    const targetCalls: string[] = [];
    const queries = {
      profiles: createQuery(null, []),
      goals: createQuery(null, []),
      daily_targets: createQuery(activeTarget, targetCalls),
      body_measurements: createQuery(null, []),
    };
    const supabase = {
      from: vi.fn((table: keyof typeof queries) => queries[table]),
    } as unknown as SupabaseClient<Database>;

    const result = await loadProfileWizardData(
      supabase,
      activeTarget.user_id,
    );

    expect(targetCalls).toContain("is:effective_to:null");
    expect(targetCalls).toContain("order:effective_from:false");
    expect(targetCalls).toContain("limit:1");
    expect(result.data.activeTargets).toEqual(activeTarget);
    expect(result.data.activeTargets).toMatchObject({
      calories: 1900,
      protein_g: 135,
      carbohydrates_g: 240,
      fat_g: 60,
      source: "manual",
    });
  });

  it("uses the target version effective during the selected local day", async () => {
    const calls: string[] = [];
    const query = {
      select: vi.fn(() => query),
      eq: vi.fn((column: string, value: string) => {
        calls.push(`eq:${column}:${value}`);
        return query;
      }),
      lt: vi.fn((column: string, value: string) => {
        calls.push(`lt:${column}:${value}`);
        return query;
      }),
      or: vi.fn((filter: string) => {
        calls.push(`or:${filter}`);
        return query;
      }),
      order: vi.fn((column: string, options: { ascending: boolean }) => {
        calls.push(`order:${column}:${options.ascending}`);
        return query;
      }),
      limit: vi.fn((count: number) => {
        calls.push(`limit:${count}`);
        return query;
      }),
      maybeSingle: vi.fn(async () => ({ data: activeTarget, error: null })),
    };
    const supabase = {
      from: vi.fn(() => query),
    } as unknown as SupabaseClient<Database>;

    const result = await loadDailyTargetsForDate(
      supabase,
      activeTarget.user_id,
      "2026-03-08",
      "America/Los_Angeles",
    );

    expect(result.data).toEqual(activeTarget);
    expect(calls).toContain("lt:effective_from:2026-03-09T07:00:00.000Z");
    expect(calls).toContain(
      "or:effective_to.is.null,effective_to.gt.2026-03-08T08:00:00.000Z",
    );
    expect(calls).toContain("order:effective_from:false");
  });
});
