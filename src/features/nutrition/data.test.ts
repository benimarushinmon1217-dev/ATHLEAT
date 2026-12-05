import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  loadCustomFoods,
  loadFoodLogsForDate,
} from "@/features/nutrition/data";
import type { Database } from "@/types/database";

function createSupabaseMock(data: unknown, calls: string[]) {
  const query = {
    select: vi.fn((columns: string) => {
      calls.push(`select:${columns}`);
      return query;
    }),
    eq: vi.fn((column: string, value: string) => {
      calls.push(`eq:${column}:${value}`);
      return query;
    }),
    order: vi.fn((column: string) => {
      calls.push(`order:${column}`);
      return Promise.resolve({ data, error: null });
    }),
  };
  return {
    from: vi.fn((table: string) => {
      calls.push(`from:${table}`);
      return query;
    }),
  } as unknown as SupabaseClient<Database>;
}

describe("nutrition data reads", () => {
  it("filters saved meal history by the authenticated owner and exact local date", async () => {
    const calls: string[] = [];
    const result = await loadFoodLogsForDate(
      createSupabaseMock([], calls),
      "00000000-0000-4000-8000-000000000001",
      "2026-11-06",
    );

    expect(result).toEqual({ logs: [], error: null });
    expect(calls).toContain("from:food_logs");
    expect(calls).toContain(
      "eq:user_id:00000000-0000-4000-8000-000000000001",
    );
    expect(calls).toContain("eq:local_date:2026-11-06");
    expect(calls).toContain("order:logged_at");
  });

  it("loads only the current user's custom foods", async () => {
    const calls: string[] = [];
    const result = await loadCustomFoods(
      createSupabaseMock([], calls),
      "00000000-0000-4000-8000-000000000001",
    );

    expect(result).toEqual({ foods: [], error: null });
    expect(calls).toContain("from:food_items");
    expect(calls).toContain(
      "eq:user_id:00000000-0000-4000-8000-000000000001",
    );
    expect(calls).toContain("order:name");
  });
});
