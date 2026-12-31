import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("supabase/migrations/20261205015000_workout_schedule.sql", "utf8");
const hardening = readFileSync("supabase/migrations/20261205021000_protect_schedule_linkage.sql", "utf8");

describe("workout schedule migration contract", () => {
  it("protects owner data and references scheduled routines and actual sessions by owner", () => {
    expect(sql).toContain("enable row level security");
    expect(sql).toContain("foreign key (routine_id, user_id) references public.workout_routines (id, user_id)");
    expect(sql).toContain("foreign key (workout_id, user_id) references public.workouts (id, user_id)");
    expect(sql).toContain("unique (user_id, local_date)");
    expect(sql).toContain("from public, anon, authenticated");
  });

  it("locks the unstarted schedule before starting and links it within the transaction", () => {
    expect(sql).toMatch(/and not skipped and workout_id is null\s+for update/);
    expect(sql).toMatch(/v_workout_id := public\.start_workout_routine\(v_routine_id\);\s+update public\.workout_schedule/);
    expect(sql).toContain("v_local_date > v_today");
    expect(sql).toContain("security invoker set search_path = ''");
  });

  it("reserves workout linkage for a minimally exposed authenticated RPC", () => {
    expect(hardening).toContain("revoke update (workout_id) on table public.workout_schedule from public, anon, authenticated");
    expect(hardening).toContain("v_user_id uuid := auth.uid()");
    expect(hardening).toMatch(/create function athleat_private\.start_scheduled_workout[\s\S]*?security definer\s+set search_path = ''/);
    expect(hardening).toMatch(/create or replace function public\.start_scheduled_workout[\s\S]*?security invoker[\s\S]*?select athleat_private\.start_scheduled_workout/);
    expect(hardening).toContain("revoke all on function athleat_private.start_scheduled_workout(uuid) from public, anon, authenticated");
    expect(hardening).toContain("revoke all on function public.start_scheduled_workout(uuid) from public, anon, authenticated");
    expect(hardening).toContain("grant execute on function public.start_scheduled_workout(uuid) to authenticated");
  });

  it("locks the routine before the plan and rechecks ownership, timing and unlinked status", () => {
    const routineLock = hardening.indexOf("perform 1 from public.workout_routines as routine");
    const lock = hardening.indexOf("perform 1 from public.workout_schedule as plan");
    expect(routineLock).toBeGreaterThanOrEqual(0);
    expect(lock).toBeGreaterThan(routineLock);
    expect(hardening.slice(lock)).toMatch(/plan\.user_id = v_user_id\s+and plan\.routine_id = v_routine_id[\s\S]*?and plan\.workout_id is null and plan\.local_date <= v_today\s+for update/);
    expect(hardening).toMatch(/v_workout_id := public\.start_workout_routine\(v_routine_id\);\s+update public\.workout_schedule\s+set workout_id = v_workout_id\s+where id = p_id and user_id = v_user_id and workout_id is null/);
  });
});
