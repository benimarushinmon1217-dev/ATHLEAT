import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { addCalendarDays, getStartOfLocalDateUtc, isValidLocalDate } from "@/lib/dates/local-date";

const dataset = {
  account: [
    "profiles", "goals", "daily_targets", "body_measurements", "food_items",
    "food_logs", "saved_meals", "food_favorites", "meal_plans", "custom_exercises", "workouts",
    "workout_routines", "workout_routine_exercises", "workout_schedule",
    "workout_exercises", "workout_sets",
  ],
  nutrition: ["food_logs"],
  workouts: ["workouts"],
  weight: ["body_measurements"],
} as const satisfies Record<string, readonly (keyof Database["public"]["Tables"])[]>;

export type ExportKind = keyof typeof dataset;
type ExportTable = (typeof dataset)[ExportKind][number];
type ExportRow = { id: string; [column: string]: unknown };

const PAGE_SIZE = 250;
const MAX_ROWS = 10_000;
const MAX_BYTES = 16 * 1024 * 1024;
const favoriteProviders = ["usda", "open_food_facts", "local", "custom"] as const;

export function isExportKind(value: string | null): value is ExportKind {
  return value !== null && Object.hasOwn(dataset, value);
}

export class ExportLimitError extends Error {}

export type ExportDates = { from: string; to: string };

export function parseExportDates(params: URLSearchParams, kind: ExportKind): ExportDates | undefined | null {
  if (!params.has("from") && !params.has("to")) return undefined;
  const from = params.get("from")?.trim();
  const to = params.get("to")?.trim();
  if (
    kind === "account" || params.getAll("from").length !== 1 || params.getAll("to").length !== 1 ||
    !from || !to || !isValidLocalDate(from) || !isValidLocalDate(to) ||
    from < "1900-01-01" || to > "9998-12-31" || from > to
  ) return null;
  return { from, to };
}

function advanceCursor(previous: string | undefined, next: unknown) {
  if (typeof next !== "string" || !next || next === previous) {
    throw new Error("Export pagination did not advance.");
  }
  return next;
}

export async function loadAccountExport(
  supabase: SupabaseClient<Database>,
  userId: string,
  kind: ExportKind,
  dates?: ExportDates,
  signal?: AbortSignal,
) {
  const data: Partial<Record<ExportTable, Record<string, unknown>[]>> = {};
  let total = 0;
  let bytes = 0;
  const append = (rows: Record<string, unknown>[], page: Record<string, unknown>[]) => {
    total += page.length;
    if (total > MAX_ROWS) throw new ExportLimitError("Export exceeds the row limit.");
    for (const row of page) {
      bytes += Buffer.byteLength(JSON.stringify(row));
      if (bytes > MAX_BYTES) throw new ExportLimitError("Export exceeds the download size limit.");
    }
    rows.push(...page);
  };
  let dateFilter: { column: string; from: string; until: string } | undefined;
  let weightDateFilter: string | undefined;
  if (dates) {
    const until = addCalendarDays(dates.to, 1);
    if (kind === "nutrition") {
      dateFilter = { column: "local_date", from: dates.from, until };
    } else if (kind === "workouts" || kind === "weight") {
      let profileQuery = supabase.from("profiles").select("timezone").eq("id", userId);
      if (signal) profileQuery = profileQuery.abortSignal(signal);
      const { data: profile, error } = await profileQuery.single();
      if (error || !profile) throw new Error("Export timezone unavailable.");
      const fromUtc = getStartOfLocalDateUtc(dates.from, profile.timezone).toISOString();
      const untilUtc = getStartOfLocalDateUtc(until, profile.timezone).toISOString();
      if (kind === "weight") {
        weightDateFilter = [
          `and(check_in_date.gte.${dates.from},check_in_date.lt.${until})`,
          `and(check_in_date.is.null,measured_at.gte.${fromUtc},measured_at.lt.${untilUtc})`,
        ].join(",");
      } else {
        dateFilter = { column: "started_at", from: fromUtc, until: untilUtc };
      }
    }
  }

  for (const table of dataset[kind]) {
    const owner = table === "profiles" ? "id" : "user_id";
    const rows: Record<string, unknown>[] = [];
    data[table] = rows;
    let after: string | undefined;

    if (table === "food_favorites") {
      for (const provider of favoriteProviders) {
        let cursor: string | undefined;
        for (;;) {
          let query = supabase.from(table).select("*").eq("user_id", userId).eq("provider", provider)
            .order("provider_id").limit(PAGE_SIZE);
          if (cursor) query = query.gt("provider_id", cursor);
          if (signal) query = query.abortSignal(signal);
          const response = await query;
          if (response.error) throw new Error("Export data unavailable.");
          if (!response.data.length) break;
          append(rows, response.data);
          cursor = advanceCursor(cursor, response.data.at(-1)?.provider_id);
        }
      }
      continue;
    }

    for (;;) {
      let query = supabase.from(table).select("*").filter(owner, "eq", userId).order("id").limit(PAGE_SIZE);
      if (dateFilter) query = query.filter(dateFilter.column, "gte", dateFilter.from).filter(dateFilter.column, "lt", dateFilter.until);
      if (weightDateFilter) query = query.or(weightDateFilter);
      if (table === "body_measurements" && kind === "weight") query = query.filter("measurement_type", "eq", "weight");
      if (after) query = query.filter("id", "gt", after);
      if (signal) query = query.abortSignal(signal);
      const response = await query;
      if (response.error) throw new Error("Export data unavailable.");
      const page = response.data as unknown as ExportRow[];
      if (!page.length) break;
      append(rows, page);
      after = advanceCursor(after, page.at(-1)?.id);
    }
  }

  return data;
}

const csvColumns = {
  nutrition: ["local_date", "timezone", "logged_at", "meal_type", "food_name_snapshot", "source", "quantity", "quantity_unit", "calories", "protein_g", "carbohydrates_g", "fat_g"],
  workouts: ["id", "name", "status", "started_at", "completed_at", "timezone", "notes"],
  weight: ["measured_at", "check_in_date", "value", "unit", "notes"],
} as const;

const csvTable = { nutrition: "food_logs", workouts: "workouts", weight: "body_measurements" } as const;

function csvCell(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value !== "string") return String(value);
  const text = /^(?:[\t\r\n]|[\s\u0000-\u001f\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f]*[=+\-@＝＋－＠])/.test(value)
    ? `'${value}`
    : value;
  return `"${text.replaceAll('"', '""')}"`;
}

export function serializeExport(
  kind: ExportKind,
  data: Awaited<ReturnType<typeof loadAccountExport>>,
) {
  const body = kind === "account" ? JSON.stringify({ version: 1, data }) : [
    csvColumns[kind].join(","),
    ...(data[csvTable[kind]] ?? []).map((row) => csvColumns[kind].map((column) => csvCell(row[column])).join(",")),
  ].join("\r\n") + "\r\n";
  if (Buffer.byteLength(body) > MAX_BYTES) throw new ExportLimitError("Export exceeds the download size limit.");
  return body;
}
