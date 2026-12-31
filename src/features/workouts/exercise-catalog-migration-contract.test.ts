import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  join(process.cwd(), "supabase", "migrations", "20261106194000_workout_tracking.sql"),
  "utf8",
);

describe("exercise catalog migration contract", () => {
  it("keeps the shared exercise catalog readable but not writable by app roles", () => {
    expect(migration).toContain("alter table public.exercise_library enable row level security");
    expect(migration).toContain("revoke all on table public.exercise_library from anon, public");
    expect(migration).toContain("grant select on table public.exercise_library to authenticated");
    expect(migration).toMatch(
      /create policy "Authenticated users can read the exercise library"\s+on public\.exercise_library for select\s+to authenticated\s+using \(true\)/,
    );
    expect(migration).not.toMatch(
      /grant\s+(?:insert|update|delete|all)\b[^;]*on table public\.exercise_library/i,
    );
  });
});
