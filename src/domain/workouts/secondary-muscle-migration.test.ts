import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(new URL(
  "../../../supabase/migrations/20261205018000_secondary_muscle_snapshots.sql",
  import.meta.url,
), "utf8");

describe("historical secondary-muscle snapshots", () => {
  it("keeps earlier records unknown and captures from the catalog at exercise insertion", () => {
    expect(migration).toMatch(/add column secondary_muscles_snapshot text\[\]\s+check/i);
    expect(migration).not.toMatch(/update public\.workout_exercises\s+set/i);
    expect(migration).toMatch(/before insert on public\.workout_exercises/i);
    expect(migration).toMatch(/from public\.custom_exercises where id = new\.custom_exercise_id and user_id = new\.user_id/i);
  });

  it("guards recorded snapshots without giving the caller a privileged function", () => {
    expect(migration).toMatch(/security invoker set search_path = ''/i);
    expect(migration).toMatch(/revoke execute .* from public, anon, authenticated/i);
    expect(migration).toMatch(/before update of secondary_muscles_snapshot on public\.workout_exercises/i);
    expect(migration).toMatch(/new\.secondary_muscles_snapshot is distinct from old\.secondary_muscles_snapshot/i);
  });
});
