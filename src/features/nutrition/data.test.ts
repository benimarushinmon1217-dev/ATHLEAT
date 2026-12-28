import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  loadCustomFoods,
  loadFoodDiscovery,
  loadFoodLogsForDate,
} from "@/features/nutrition/data";
import type { Database } from "@/types/database";

function createSupabaseMock(data: unknown, calls: string[]) {
  const rows = Array.isArray(data) ? data : [];
  let from = 0;
  let to = Number.MAX_SAFE_INTEGER;
  const query = {
    select: vi.fn((columns: string) => {
      calls.push(`select:${columns}`);
      return query;
    }),
    eq: vi.fn((column: string, value: string) => {
      calls.push(`eq:${column}:${value}`);
      return query;
    }),
    gte: vi.fn((column: string, value: string) => {
      calls.push(`gte:${column}:${value}`);
      return query;
    }),
    order: vi.fn((column: string) => {
      calls.push(`order:${column}`);
      return query;
    }),
    range: vi.fn((start: number, end: number) => {
      from = start;
      to = end;
      calls.push(`range:${start}:${end}`);
      return query;
    }),
    then: (
      resolve: (value: { data: unknown[]; error: null }) => unknown,
      reject: (reason: unknown) => unknown,
    ) => Promise.resolve({ data: rows.slice(from, to + 1), error: null }).then(resolve, reject),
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

  it("pages large custom-food and daily-log histories past the API row cap", async () => {
    const rows = Array.from({ length: 1001 }, (_, index) => ({ id: "row-" + index }));
    const customCalls: string[] = [];
    const customFoods = await loadCustomFoods(
      createSupabaseMock(rows, customCalls),
      "00000000-0000-4000-8000-000000000001",
    );
    expect(customFoods.foods).toHaveLength(1001);
    expect(customFoods.foods.at(-1)?.id).toBe("row-1000");
    expect(customCalls.filter((call) => call.startsWith("range:"))).toEqual([
      "range:0:499", "range:500:999", "range:1000:1499",
    ]);

    const logCalls: string[] = [];
    const logs = await loadFoodLogsForDate(
      createSupabaseMock(rows, logCalls),
      "00000000-0000-4000-8000-000000000001",
      "2026-12-29",
    );
    expect(logs.logs).toHaveLength(1001);
    expect(logs.logs.at(-1)?.id).toBe("row-1000");
    expect(logCalls.filter((call) => call.startsWith("range:"))).toEqual([
      "range:0:499", "range:500:999", "range:1000:1499",
    ]);
  });

  it("uses all recent logs for food discovery ranking", async () => {
    const rows = Array.from({ length: 501 }, (_, index) => ({
      id: "row-" + index,
      food_item_id: null,
      source_food_id: index === 0 || index === 500 ? "common-food" : "food-" + index,
      source: "local",
      food_name_snapshot: index === 0 || index === 500 ? "Common food" : "Food " + index,
      quantity: 1,
      quantity_unit: "serving",
    }));
    const calls: string[] = [];
    const result = await loadFoodDiscovery(
      createSupabaseMock(rows, calls),
      "00000000-0000-4000-8000-000000000001",
      "2026-11-29",
    );

    expect(result.recent[0]).toMatchObject({ id: "common-food", frequency: 2 });
    expect(result.frequent).toContainEqual(expect.objectContaining({ id: "common-food", frequency: 2 }));
    expect(calls).toContain("gte:local_date:2026-11-29");
    expect(calls.filter((call) => call.startsWith("range:"))).toEqual([
      "range:0:499", "range:500:999",
    ]);
  });
});
