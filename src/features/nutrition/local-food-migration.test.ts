import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  join(process.cwd(), "supabase", "migrations", "20261206010000_local_philippine_foods.sql"),
  "utf8",
);

describe("local Philippine food migration", () => {
  it("allows local and estimated log sources while preserving existing sources", () => {
    expect(migration).toContain("drop constraint food_logs_source_check");
    expect(migration).toContain("'local'");
    expect(migration).toContain("'ai_estimated'");
    expect(migration).toContain("'user_estimated'");
    expect(migration).toContain("food_favorites_provider_check");
    expect(migration).toContain("'open_food_facts'");
    expect(migration).not.toMatch(/delete\s+from\s+public\.(food_logs|food_favorites)/i);
  });
});
