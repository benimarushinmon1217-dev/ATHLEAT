import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const workoutMigration = readFileSync(
  "supabase/migrations/20261106194000_workout_tracking.sql",
  "utf8",
);
const activeSetMigration = readFileSync(
  "supabase/migrations/20261230100000_restrict_completed_workout_set_changes.sql",
  "utf8",
);
const userOwnedTables = [
  "custom_exercises",
  "workouts",
  "workout_exercises",
  "workout_sets",
] as const;
const actions = ["select", "insert", "update", "delete"] as const;

const policyFor = (
  table: (typeof userOwnedTables)[number],
  action: (typeof actions)[number],
) => {
  const source =
    table === "workout_sets" && (action === "update" || action === "delete")
      ? activeSetMigration
      : workoutMigration;
  return source.match(
    new RegExp(
      `create\\s+policy\\s+[^;]*?\\bon public\\.${table}\\s+for ${action}\\b[\\s\\S]*?;`,
      "i",
    ),
  )?.[0] ?? "";
};

describe("workout table access migration contract", () => {
  it("restricts direct CRUD grants to authenticated users on user-owned tables", () => {
    for (const table of userOwnedTables) {
      expect(workoutMigration).toMatch(
        new RegExp(`alter table public\\.${table} enable row level security`, "i"),
      );
      expect(workoutMigration).toMatch(
        new RegExp(`revoke all on table public\\.${table} from anon, public`, "i"),
      );
      expect(workoutMigration).toMatch(
        new RegExp(
          `grant select, insert, update, delete on table public\\.${table} to authenticated`,
          "i",
        ),
      );
      expect(workoutMigration).not.toMatch(
        new RegExp(
          `grant\\s+[^;]+on table public\\.${table} to (?:anon|public)\\b`,
          "i",
        ),
      );
    }
  });

  it("applies an authenticated owner predicate to every CRUD policy", () => {
    for (const table of userOwnedTables) {
      for (const action of actions) {
        const policy = policyFor(table, action);
        expect(policy, `missing ${action} policy for ${table}`).not.toBe("");
        expect(policy).toMatch(/to authenticated/i);
        expect(policy).toContain("(select auth.uid()) = user_id");

        if (action === "select" || action === "update" || action === "delete") {
          expect(policy).toMatch(/using\s*\(/i);
        }
        if (action === "insert" || action === "update") {
          expect(policy).toMatch(/with check\s*\(/i);
        }
        if (
          (table === "workout_exercises" || table === "workout_sets") &&
          action !== "select"
        ) {
          expect(policy).toContain("w.status = 'in_progress'");
        }
      }
    }
  });
});
