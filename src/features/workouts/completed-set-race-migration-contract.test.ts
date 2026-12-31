import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const baseMigration = readFileSync(
  "supabase/migrations/20261106194000_workout_tracking.sql",
  "utf8",
);
const raceMigration = readFileSync(
  "supabase/migrations/20261230110000_protect_completed_workout_set_races.sql",
  "utf8",
);
const insertRaceMigration = readFileSync(
  "supabase/migrations/20261230120000_protect_workout_set_insert_races.sql",
  "utf8",
);

describe("completed workout set race migration contract", () => {
  it("attaches the parent-lock trigger to set inserts, updates, and deletes", () => {
    expect(baseMigration).toMatch(
      /create trigger keep_completed_workout_recorded_before_write\s+before update or delete on public\.workout_sets\s+for each row execute function public\.keep_completed_workout_recorded\(\)/,
    );
    expect(raceMigration).toMatch(
      /create or replace function public\.keep_completed_workout_recorded\(\)[\s\S]*?returns trigger[\s\S]*?set search_path = ''/,
    );
    expect(insertRaceMigration).toMatch(
      /create trigger keep_completed_workout_recorded_before_write\s+before insert or update or delete on public\.workout_sets\s+for each row execute function public\.keep_completed_workout_recorded\(\)/,
    );
    expect(insertRaceMigration).toContain(
      "drop trigger if exists keep_completed_workout_recorded_before_write\n  on public.workout_sets;",
    );
  });

  it("locks the inserted set's parent workout before accepting the insert", () => {
    expect(insertRaceMigration).toContain(
      "if tg_op = 'INSERT' then\n    v_user_id := new.user_id;\n    v_workout_exercise_id := new.workout_exercise_id;",
    );
    expect(insertRaceMigration).toMatch(
      /where we\.id = v_workout_exercise_id\s+and we\.user_id = v_user_id\s+for update of w/,
    );
  });

  it("locks the workout before accepting a set mutation only while it is active", () => {
    const lock = raceMigration.indexOf("for update of w");
    const statusCheck = raceMigration.indexOf("if not found or v_status <> 'in_progress'");

    expect(lock).toBeGreaterThan(raceMigration.indexOf("from public.workout_exercises we"));
    expect(statusCheck).toBeGreaterThan(lock);
    expect(raceMigration).toContain(
      "raise exception 'Sets can only be changed during an active workout'",
    );
  });

  it("keeps the trigger function invoker-scoped", () => {
    const functionDefinition = raceMigration.match(
      /create or replace function public\.keep_completed_workout_recorded\(\)([\s\S]*?)as \$\$/,
    )?.[1];

    expect(functionDefinition).toBeDefined();
    expect(functionDefinition).not.toMatch(/\bsecurity\s+definer\b/i);
  });

  it("locks only the parent workout linked to the set owner and exercise", () => {
    expect(raceMigration).toMatch(
      /join public\.workouts w on w\.id = we\.workout_id and w\.user_id = we\.user_id[\s\S]*?where we\.id = old\.workout_exercise_id\s+and we\.user_id = old\.user_id\s+for update of w/,
    );
    expect(insertRaceMigration).toMatch(
      /join public\.workouts w on w\.id = we\.workout_id and w\.user_id = we\.user_id[\s\S]*?where we\.id = v_workout_exercise_id\s+and we\.user_id = v_user_id\s+for update of w/,
    );
    expect(raceMigration).toMatch(/select w\.status into v_status[\s\S]*?for update of w/);
  });

  it("preserves cascade deletes and prevents moving a set between owners or exercises", () => {
    const cascadeBypass = raceMigration.indexOf(
      "if pg_catalog.pg_trigger_depth() > 1 then",
    );
    const immutableSetCheck = raceMigration.indexOf("if tg_op = 'UPDATE'");
    const parentLock = raceMigration.indexOf("for update of w");

    expect(cascadeBypass).toBeGreaterThanOrEqual(0);
    expect(immutableSetCheck).toBeGreaterThan(cascadeBypass);
    expect(parentLock).toBeGreaterThan(immutableSetCheck);
    expect(raceMigration).toContain("if tg_op = 'DELETE' then return old; end if;");
    expect(raceMigration).toContain(
      "row(new.user_id, new.workout_exercise_id)\n       is distinct from row(old.user_id, old.workout_exercise_id)",
    );
    expect(raceMigration).toContain(
      "raise exception 'A workout set owner and exercise are immutable'",
    );
  });
});
