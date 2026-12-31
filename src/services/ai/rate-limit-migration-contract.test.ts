import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  new URL("../../../supabase/migrations/20261205012000_durable_ai_quota.sql", import.meta.url),
  "utf8",
).toLowerCase();

const helperStart = sql.indexOf("create function athleat_private.consume_ai_quota()");
const wrapperStart = sql.indexOf("create function public.consume_ai_quota()");
const privateQuotaFunction = sql.slice(helperStart, wrapperStart);
const publicQuotaFunction = sql.slice(wrapperStart);

describe("durable AI quota migration contract", () => {
  it("keeps quota state private, row-protected, and keyed per authenticated user", () => {
    expect(sql).toContain("revoke all on schema athleat_private from public, anon, authenticated");
    expect(sql).toContain("alter table athleat_private.ai_quota_settings enable row level security");
    expect(sql).toContain("alter table athleat_private.ai_quota_windows enable row level security");
    expect(sql).toContain("revoke all on athleat_private.ai_quota_settings, athleat_private.ai_quota_windows");
    expect(sql).toContain("user_id uuid primary key references auth.users(id) on delete cascade");
    expect(sql).toContain("request_limit integer not null check (request_limit between 1 and 1000)");
    expect(sql).toContain("window_seconds integer not null check (window_seconds between 1 and 86400)");
  });

  it("consumes quota in a caller-bound definer with an empty search path and atomic per-user upsert", () => {
    expect(privateQuotaFunction).toMatch(
      /language plpgsql\s+security definer\s+set search_path = ''/,
    );
    expect(privateQuotaFunction).toContain("caller uuid := auth.uid()");
    expect(privateQuotaFunction).toMatch(/if caller is null then[\s\S]*using errcode = '42501'/);
    expect(privateQuotaFunction).toMatch(/on conflict \(user_id\) do update/);
    expect(privateQuotaFunction).toContain("where current_window.reset_at <= checked_at");
    expect(privateQuotaFunction).toContain("or current_window.request_count < quota.request_limit");
    expect(sql).toContain(
      "grant execute on function athleat_private.consume_ai_quota() to authenticated",
    );
  });

  it("exposes the quota through an authenticated-only invoker wrapper", () => {
    expect(publicQuotaFunction).toMatch(
      /language sql\s+security invoker\s+set search_path = ''/,
    );
    expect(publicQuotaFunction).toContain("select athleat_private.consume_ai_quota()");
    expect(publicQuotaFunction).toContain(
      "revoke execute on function public.consume_ai_quota() from public, anon",
    );
    expect(publicQuotaFunction).toContain(
      "grant execute on function public.consume_ai_quota() to authenticated",
    );
  });
});
