import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20261205010000_saved_meals.sql",
  "utf8",
);
const savedMealDomain = readFileSync("src/domain/nutrition/saved-meal.ts", "utf8");

describe("saved meal migration contract", () => {
  it("keeps saved meals private to the owning authenticated user", () => {
    expect(migration).toContain("user_id uuid not null references auth.users (id) on delete cascade");
    expect(migration).toContain("alter table public.saved_meals enable row level security");
    expect(migration).toContain("revoke all on table public.saved_meals from public, anon, authenticated");
    expect(migration).toContain("grant select, insert, delete on table public.saved_meals to authenticated");

    for (const operation of ["select", "insert", "delete"]) {
      const policy = migration.match(
        new RegExp(`on public\\.saved_meals\\s+for ${operation}[\\s\\S]*?;`, "i"),
      )?.[0] ?? "";
      expect(policy).toContain("to authenticated");
      expect(policy).toContain("(select auth.uid()) = user_id");
    }
    expect(migration).not.toMatch(/grant\s+update\b[^;]*saved_meals/i);
  });

  it("bounds recipe snapshots to the same ingredient limit as the application", () => {
    expect(migration).toContain("char_length(btrim(name)) between 1 and 100");
    expect(migration).toContain("servings between 1 and 1000");
    expect(migration).toMatch(
      /jsonb_typeof\(ingredients\) = 'array'[\s\S]*?jsonb_array_length\(ingredients\) between 1 and 100/,
    );
    expect(savedMealDomain).toContain("MAX_MEAL_INGREDIENTS = 100");
  });
});
