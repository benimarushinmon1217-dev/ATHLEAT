import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("supabase/migrations/20261205011000_workout_routines.sql", "utf8");

describe("workout routine migration contract", () => {
  it("keeps routine parents and exercises private and owner-linked", () => {
    expect(sql).toContain("alter table public.workout_routines enable row level security");
    expect(sql).toContain("alter table public.workout_routine_exercises enable row level security");
    expect(sql.match(/using \(\(select auth\.uid\(\)\) = user_id\)/g)).toHaveLength(2);
    expect(sql).toContain("foreign key (routine_id, user_id)");
    expect(sql).toContain("foreign key (custom_exercise_id, user_id)");
  });

  it("runs routine mutations as the caller and revokes anonymous execution", () => {
    expect(sql.match(/security invoker set search_path = ''/g)).toHaveLength(2);
    expect(sql).toContain("revoke all on function public.save_workout_routine(uuid, text, jsonb) from public, anon");
    expect(sql).toContain("revoke all on function public.start_workout_routine(uuid) from public, anon");
  });

  it("starts a session and populates workouts, exercises, and sets in one function call", () => {
    const start = sql.split("create function public.start_workout_routine")[1];
    expect(start).toMatch(/insert into public\.workouts[\s\S]*?insert into public\.workout_exercises[\s\S]*?insert into public\.workout_sets/);
    expect(start).toContain("and onboarding_completed_at is not null");
    expect(start).toContain("where id = p_id and user_id = v_user_id for share");
  });
});
