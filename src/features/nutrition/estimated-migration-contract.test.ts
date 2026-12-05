import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  join(
    process.cwd(),
    "supabase",
    "migrations",
    "20261106200000_estimated_nutrition.sql",
  ),
  "utf8",
);

describe("estimated nutrition migration contract", () => {
  it("extends existing food logs without creating parallel meal tables", () => {
    expect(migration).toContain("alter table public.food_logs");
    expect(migration).toContain("'ai_estimated'");
    expect(migration).toContain("'user_estimated'");
    expect(migration).toContain("add column estimation_confidence");
    expect(migration).not.toMatch(/create table public\.(food_logs|meal_logs)/i);
  });

  it("keeps estimate provenance immutable with the nutrient snapshots", () => {
    expect(migration).toContain("new.estimation_confidence");
    expect(migration).toContain("old.estimation_confidence");
    expect(migration).toContain("new.estimation_note");
    expect(migration).toContain("old.estimation_note");
    expect(migration).toContain(
      "Food log nutrition snapshots and date provenance are immutable",
    );
  });
});
