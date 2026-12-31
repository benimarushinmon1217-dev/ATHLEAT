import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const migrationsDirectory = join(process.cwd(), "supabase", "migrations");
const migrationSource = readdirSync(migrationsDirectory)
  .filter((name) => name.endsWith(".sql"))
  .sort()
  .map((name) => readFileSync(join(migrationsDirectory, name), "utf8"))
  .join("\n");
const publicTables = [...migrationSource.matchAll(
  /create\s+table\s+public\.([a-z_][a-z0-9_]*)\s*\(/gi,
) ].map((match) => match[1]);

describe("public table RLS inventory", () => {
  it("enables row-level security for every table created in public", () => {
    expect(publicTables.length).toBeGreaterThan(0);
    expect(new Set(publicTables).size).toBe(publicTables.length);

    for (const table of publicTables) {
      expect(migrationSource).toMatch(
        new RegExp(`alter\\s+table\\s+public\\.${table}\\s+enable\\s+row level security\\b`, "i"),
      );
    }
  });

  it("defines at least one policy for every RLS-protected public table", () => {
    for (const table of publicTables) {
      expect(migrationSource).toMatch(
        new RegExp(`create\\s+policy\\s+[^;]*?\\bon\\s+public\\.${table}\\b`, "i"),
      );
    }
  });
});
