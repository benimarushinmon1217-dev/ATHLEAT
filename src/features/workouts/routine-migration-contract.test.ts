import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("supabase/migrations/20261205011000_workout_routines.sql", "utf8");
const setCountMigration = readFileSync(
  "supabase/migrations/20261229001000_workout_routine_set_count_range.sql",
  "utf8",
);
const staleRoutineMigration = readFileSync(
  "supabase/migrations/20270101010000_guard_stale_workout_routine_saves.sql",
  "utf8",
);
const routineBuilder = readFileSync("src/features/workouts/components/routine-builder.tsx", "utf8");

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
    expect(sql).toContain("grant execute on function public.save_workout_routine(uuid, text, jsonb) to authenticated");
    expect(sql).toContain("grant execute on function public.start_workout_routine(uuid) to authenticated");
  });

  it("starts a session and populates workouts, exercises, and sets in one function call", () => {
    const start = sql.split("create function public.start_workout_routine")[1];
    expect(start).toMatch(/insert into public\.workouts[\s\S]*?insert into public\.workout_exercises[\s\S]*?insert into public\.workout_sets/);
    expect(start).toContain("and onboarding_completed_at is not null");
    expect(start).toContain("where id = p_id and user_id = v_user_id for share");
  });

  it("keeps the 16-set UI and schema limit accepted by the database", () => {
    expect(sql).toContain("set_count integer not null check (set_count between 1 and 10)");
    expect(setCountMigration).toContain("drop constraint if exists workout_routine_exercises_set_count_check");
    expect(setCountMigration).toContain("check (set_count between 1 and 16)");
    expect(routineBuilder).toContain("required min={1} max={16}");
  });

  it("keeps routine drafts stable when the display unit changes", () => {
    expect(routineBuilder).toContain(
      "loadLb: exercise.load_lb",
    );
    expect(routineBuilder).toContain(
      "value={getRoutineLoadInput(exercise.loadLb, weightUnit) ?? \"\"}",
    );
    expect(routineBuilder).toContain('unit: "lb"');
    expect(routineBuilder).toContain("step={getRoutineLoadInputStep(weightUnit)}");
  });

  it("guards routine replacement by the displayed version inside the RPC", () => {
    expect(staleRoutineMigration).toContain(
      "drop function public.save_workout_routine(uuid, text, jsonb)",
    );
    expect(staleRoutineMigration).toContain("p_expected_updated_at timestamptz");
    expect(staleRoutineMigration).toMatch(
      /where id = p_id\s+and user_id = v_user_id\s+and updated_at = p_expected_updated_at/,
    );
    expect(staleRoutineMigration).toContain(
      "raise exception 'Routine changed in another session' using errcode = '40001'",
    );
    expect(staleRoutineMigration).toMatch(
      /if not found then[\s\S]*?errcode = '40001'[\s\S]*?delete from public\.workout_routine_exercises/,
    );
    expect(staleRoutineMigration).toContain(
      "grant execute on function public.save_workout_routine(uuid, text, jsonb, timestamptz) to authenticated",
    );
    expect(routineBuilder).toContain("expectedUpdatedAt: editingUpdatedAt");
    expect(routineBuilder).toContain("setEditingUpdatedAt(duplicate ? undefined : routine.updated_at)");
  });
});
