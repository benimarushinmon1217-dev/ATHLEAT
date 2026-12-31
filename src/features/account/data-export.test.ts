import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

vi.mock("server-only", () => ({}));

import { ExportLimitError, isExportKind, loadAccountExport, parseExportDates, serializeExport } from "./data-export";

function pagedClient(pages: Record<string, unknown>[][]) {
  const filter = vi.fn();
  const or = vi.fn();
  const abortSignal = vi.fn();
  const from = vi.fn((table: string) => {
    const page = table === "profiles" ? [] : pages.shift() ?? [];
    abortSignal.mockImplementation(() => query);
    const query = {
      select: vi.fn(() => query),
      filter: filter.mockImplementation(() => query),
      or: or.mockImplementation(() => query),
      order: vi.fn(() => query),
      limit: vi.fn(() => query),
      eq: vi.fn(() => query),
      abortSignal,
      single: vi.fn(async () => ({ data: { timezone: "America/Los_Angeles" }, error: null })),
      then: (resolve: (result: { data: typeof page; error: null }) => unknown) =>
        Promise.resolve({ data: page, error: null }).then(resolve),
    };
    return query;
  });
  return { client: { from } as unknown as SupabaseClient<Database>, from, filter, or, abortSignal };
}

describe("account export", () => {
  it("only accepts supported datasets", () => {
    expect(isExportKind("weight")).toBe(true);
    expect(isExportKind("toString")).toBe(false);
    expect(isExportKind("auth.users")).toBe(false);
  });

  it("includes local food favorites in the owner-scoped account export", async () => {
    const favoriteProviders: string[] = [];
    const from = vi.fn((table: string) => {
      const query = {
        select: vi.fn(() => query),
        filter: vi.fn(() => query),
        or: vi.fn(() => query),
        order: vi.fn(() => query),
        limit: vi.fn(() => query),
        eq: vi.fn((column: string, value: string) => {
          if (table === "food_favorites" && column === "provider") favoriteProviders.push(value);
          return query;
        }),
        then: (resolve: (result: { data: never[]; error: null }) => unknown) =>
          Promise.resolve({ data: [] as never[], error: null }).then(resolve),
      };
      return query;
    });

    await loadAccountExport({ from } as unknown as SupabaseClient<Database>, "owner", "account");
    expect(favoriteProviders).toEqual(["usda", "open_food_facts", "local", "custom"]);
  });

  it("exports a logged local PhilFCT food only for the requested owner", async () => {
    const localFoodLog = {
      id: "local-rice-log",
      user_id: "owner",
      local_date: "2026-12-29",
      timezone: "Asia/Manila",
      logged_at: "2026-12-29T04:00:00.000Z",
      meal_type: "dinner",
      food_name_snapshot: "Cooked white rice",
      source: "local",
      quantity: 150,
      quantity_unit: "g",
      calories: 193.5,
      protein_g: 3.15,
      carbohydrates_g: 44.55,
      fat_g: 0.3,
    };
    const ownerClient = pagedClient([[localFoodLog]]);
    const ownerData = await loadAccountExport(ownerClient.client, "owner", "nutrition");
    const csv = serializeExport("nutrition", ownerData);

    expect(ownerClient.filter).toHaveBeenCalledWith("user_id", "eq", "owner");
    expect(ownerData.food_logs).toEqual([localFoodLog]);
    expect(csv).toContain("Cooked white rice");
    expect(csv).toContain('"local"');
    expect(csv).toContain("193.5,3.15,44.55,0.3");

    const otherClient = pagedClient([[]]);
    const otherData = await loadAccountExport(otherClient.client, "other", "nutrition");
    expect(otherClient.filter).toHaveBeenCalledWith("user_id", "eq", "other");
    expect(serializeExport("nutrition", otherData)).not.toContain("Cooked white rice");
  });

  it("exports only the requested user's weight rows and paginates a short page", async () => {
    const page = [{ id: "first", value: 74, unit: "kg" }];
    const limit = vi.fn();
    const filter = vi.fn();
    const order = vi.fn();
    const select = vi.fn();
    const client = { from: vi.fn(() => ({ select })) };
    const query = { order, filter, limit, then: vi.fn() };
    select.mockReturnValue(query);
    filter.mockReturnValue(query);
    order.mockReturnValue(query);
    limit.mockReturnValue(query);
    query.then
      .mockImplementationOnce((resolve) => resolve({ data: page, error: null }))
      .mockImplementationOnce((resolve) => resolve({ data: [], error: null }));
    const data = await loadAccountExport(client as unknown as SupabaseClient<Database>, "verified-owner", "weight");

    expect(data.body_measurements).toEqual(page);
    expect(client.from.mock.calls).toEqual([["body_measurements"], ["body_measurements"]]);
    expect(filter.mock.calls).toEqual([
      ["user_id", "eq", "verified-owner"], ["measurement_type", "eq", "weight"],
      ["user_id", "eq", "verified-owner"], ["measurement_type", "eq", "weight"], ["id", "gt", "first"],
    ]);
  });

  it("preserves unknown and zero distinctly and escapes spreadsheet formulas, quotes and commas", () => {
    const csv = serializeExport("nutrition", { food_logs: [{
      food_name_snapshot: ' =SUM(1,"2"), oats', calories: 0, protein_g: null, carbohydrates_g: 0, fat_g: null,
    }] });
    expect(csv).toContain(`"' =SUM(1,""2""), oats"`);
    expect(csv).toContain(",0,,0,\r\n");
  });

  it("rejects supplied blank, duplicated, or invalid dates rather than exporting all history", () => {
    expect(parseExportDates(new URLSearchParams(), "nutrition")).toBeUndefined();
    for (const value of [
      "from=&to=",
      "from=+&to=+",
      "from=2026-04-01&from=2026-04-02&to=2026-04-04",
      "from=2026-02-29&to=2026-03-01",
      "from=2026-12-06&to=2026-12-05",
    ]) expect(parseExportDates(new URLSearchParams(value), "nutrition")).toBeNull();
  });

  it("uses the saved check-in date and limits timestamp fallback to older weights", async () => {
    const { client, from, filter, or } = pagedClient([[{ id: "recorded" }]]);
    await loadAccountExport(client, "owner", "weight", { from: "2026-03-08", to: "2026-03-08" });
    expect(from.mock.calls).toEqual([["profiles"], ["body_measurements"], ["body_measurements"]]);
    expect(filter).toHaveBeenCalledWith("user_id", "eq", "owner");
    expect(filter).toHaveBeenCalledWith("measurement_type", "eq", "weight");
    const expected = "and(check_in_date.gte.2026-03-08,check_in_date.lt.2026-03-09)," +
      "and(check_in_date.is.null,measured_at.gte.2026-03-08T08:00:00.000Z,measured_at.lt.2026-03-09T07:00:00.000Z)";
    expect(or.mock.calls).toEqual([[expected], [expected]]);
  });

  it("applies the caller signal to every export page request", async () => {
    const controller = new AbortController();
    const { client, abortSignal } = pagedClient([[{ id: "first" }], []]);

    await loadAccountExport(client, "owner", "nutrition", undefined, controller.signal);

    expect(abortSignal).toHaveBeenCalledTimes(2);
    expect(abortSignal).toHaveBeenNthCalledWith(1, controller.signal);
    expect(abortSignal).toHaveBeenNthCalledWith(2, controller.signal);
  });

  it("rejects a stalled page rather than returning duplicates or retrying indefinitely", async () => {
    const { client, from } = pagedClient([[{ id: "same" }], [{ id: "same" }]]);
    await expect(loadAccountExport(client, "owner", "nutrition")).rejects.toThrow("did not advance");
    expect(from).toHaveBeenCalledTimes(2);
  });

  it("accepts exactly 10,000 rows and rejects the first record beyond the limit", async () => {
    const pages = Array.from({ length: 40 }, (_, page) =>
      Array.from({ length: 250 }, (_, index) => ({ id: String(page * 250 + index) })),
    );
    const atLimit = pagedClient([...pages]);
    const data = await loadAccountExport(atLimit.client, "owner", "nutrition");
    expect(data.food_logs).toHaveLength(10_000);
    expect(atLimit.from).toHaveBeenCalledTimes(41);
    const overLimit = pagedClient([...pages, [{ id: "overflow" }]]);
    await expect(loadAccountExport(overLimit.client, "owner", "nutrition")).rejects.toBeInstanceOf(ExportLimitError);
  });

  it("counts UTF-8 bytes while loading pages", async () => {
    const notes = "測".repeat(2 * 1024 * 1024);
    const { client } = pagedClient([[{ id: "first", notes }], [{ id: "second", notes }], [{ id: "third", notes }]]);
    await expect(loadAccountExport(client, "owner", "weight")).rejects.toBeInstanceOf(ExportLimitError);
  });

  it("treats full-width formula prefixes as text even after invisible characters", () => {
    for (const prefix of ["＝", "＋", "－", "＠", "\u200b＝", "\u2060＋", "\u200e＠", "\uFEFF="]) {
      const csv = serializeExport("workouts", { workouts: [{ name: `${prefix}text` }] });
      expect(csv).toContain(`"'${prefix}text"`);
    }
  });
});
