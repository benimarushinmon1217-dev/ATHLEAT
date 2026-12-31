import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20261205016000_meal_plans.sql",
  "utf8",
);

const policyFor = (action: "select" | "insert" | "update" | "delete") =>
  migration.match(
    new RegExp(
      `create\\s+policy\\s+[^;]*?\\bon public\\.meal_plans\\s+for ${action}\\b[\\s\\S]*?;`,
      "i",
    ),
  )?.[0] ?? "";

describe("meal plan table migration contract", () => {
  it("enables RLS and grants only the table operations the app uses", () => {
    expect(migration).toMatch(
      /alter table public\.meal_plans enable row level security/i,
    );
    expect(migration).toMatch(
      /revoke all on table public\.meal_plans from public, anon, authenticated/i,
    );
    expect(migration).toMatch(
      /grant select, insert, delete on table public\.meal_plans to authenticated/i,
    );
    expect(migration).toMatch(
      /grant update \(planned_servings, planned_date, meal_type\) on table public\.meal_plans to authenticated/i,
    );
    expect(migration).not.toMatch(
      /grant\s+(?:update|all)\s+on table public\.meal_plans\b/i,
    );
  });

  it("scopes each authenticated CRUD policy to the owning user", () => {
    for (const action of ["select", "insert", "update", "delete"] as const) {
      const policy = policyFor(action);
      expect(policy, `missing ${action} policy`).not.toBe("");
      expect(policy).toMatch(/to authenticated/i);
      expect(policy).toContain("(select auth.uid()) = user_id");
      if (action === "select" || action === "update" || action === "delete") {
        expect(policy).toMatch(/using\s*\(/i);
      }
      if (action === "insert" || action === "update") {
        expect(policy).toMatch(/with check\s*\(/i);
      }
    }
  });
});
