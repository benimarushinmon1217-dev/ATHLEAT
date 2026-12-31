import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("supabase/migrations/20261206000000_account_deletion.sql", "utf8");

describe("account deletion migration contract", () => {
  it("stores one private, user-owned request with a fixed seven-day deadline", () => {
    expect(sql).toContain("user_id uuid primary key references auth.users (id) on delete cascade");
    expect(sql).toContain("requested_at timestamptz not null default now()");
    expect(sql).toContain("delete_after timestamptz not null default (now() + interval '7 days')");
    expect(sql).toContain("on public.account_deletion_requests (delete_after, user_id)");
    expect(sql).toContain("alter table public.account_deletion_requests enable row level security");
    expect(sql).toContain("revoke all on table public.account_deletion_requests from public, anon, authenticated");
    expect(sql).toContain("grant select on table public.account_deletion_requests to authenticated");
    expect(sql).toContain('create policy "Users can read their own account deletion request"');
    expect(sql).toMatch(/insert into public\.account_deletion_requests \(user_id\)[\s\S]*?on conflict \(user_id\) do nothing/);
  });

  it("limits request and cancellation RPCs to the caller and preserves cancellation before the deadline", () => {
    expect(sql).toContain("v_user_id uuid := auth.uid()");
    expect(sql).toContain("delete_after > clock_timestamp()");
    expect(sql).toMatch(/create function public\.request_account_deletion\(\)[\s\S]*?language plpgsql\s+security definer\s+set search_path = ''/);
    expect(sql).toMatch(/create function public\.cancel_account_deletion\(\)[\s\S]*?language plpgsql\s+security definer\s+set search_path = ''/);
    expect(sql).toContain("grant execute on function public.request_account_deletion() to authenticated");
    expect(sql).toContain("grant execute on function public.cancel_account_deletion() to authenticated");
    expect(sql).toMatch(/revoke all on function public\.request_account_deletion\(\) from public, anon, authenticated/);
    expect(sql).toMatch(/revoke all on function public\.cancel_account_deletion\(\) from public, anon, authenticated/);
  });

  it("purges a locked batch of due users in foreign-key-safe order for service role only", () => {
    const purgeFunction = sql
      .split("create function public.purge_due_account_deletions()")[1]
      ?.split("$$;")[0] ?? "";

    expect(purgeFunction).toMatch(/language plpgsql\s+security definer\s+set search_path = ''/);
    expect(purgeFunction).toContain("request.delete_after <= clock_timestamp()");
    expect(sql).toMatch(/limit 50\s+for update of request skip locked/);
    expect(sql).toContain("if auth.role() is distinct from 'service_role'");
    expect(sql).toMatch(/revoke all on function public\.purge_due_account_deletions\(\) from public, anon, authenticated/);
    expect(sql).toContain("grant execute on function public.purge_due_account_deletions() to service_role");
    expect(sql).toMatch(/delete from public\.workout_routine_exercises[\s\S]*?delete from public\.workout_exercises[\s\S]*?delete from public\.custom_exercises[\s\S]*?delete from auth\.users/);
  });
});
