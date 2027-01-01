import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20270101030000_protect_workout_exercise_completion_races.sql",
  "utf8",
);
const raceRunner = readFileSync("scripts/verify-workout-set-races.mjs", "utf8");

describe("workout exercise completion race migration", () => {
  it("locks the parent workout before permitting direct exercise writes", () => {
    expect(migration).toMatch(/before insert or update or delete on public\.workout_exercises/i);
    expect(migration).toMatch(/from public\.workouts w[\s\S]*?for update of w/i);
    expect(migration).toMatch(/not found or v_status <> 'in_progress'/i);
    expect(migration).toContain("pg_catalog.pg_trigger_depth() > 1");
    expect(migration).toContain("A workout exercise owner and workout are immutable");
  });

  it("reproduces exercise deletion racing workout completion in disposable PostgreSQL", () => {
    expect(raceRunner).toContain("20270101030000_protect_workout_exercise_completion_races.sql");
    expect(raceRunner).toContain('label: "exercise-delete"');
    expect(raceRunner).toContain("The rejected stale exercise delete removed an exercise or its set.");
  });
});
