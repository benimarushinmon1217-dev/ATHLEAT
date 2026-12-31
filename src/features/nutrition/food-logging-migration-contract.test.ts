import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20261106193000_nutrition_food_logging.sql",
  "utf8",
);
const userOwnedTables = ["food_items", "food_logs"] as const;

describe("nutrition food logging migration contract", () => {
  it("enables RLS and grants row operations only to authenticated users", () => {
    for (const table of userOwnedTables) {
      expect(migration).toMatch(
        new RegExp(`alter table public\\.${table} enable row level security`, "i"),
      );
      expect(migration).toMatch(
        new RegExp(`revoke all on table public\\.${table} from anon, public`, "i"),
      );
      expect(migration).toMatch(
        new RegExp(`grant select, insert, update, delete on table public\\.${table} to authenticated`, "i"),
      );
    }
  });

  it("scopes every read and write policy to the signed-in owner", () => {
    for (const table of userOwnedTables) {
      for (const operation of ["select", "insert", "update", "delete"]) {
        const policy = migration.match(
          new RegExp(
            `create policy [^;]*?on public\\.${table}\\s+for ${operation}[\\s\\S]*?;`,
            "i",
          ),
        )?.[0] ?? "";
        expect(policy).toContain("to authenticated");
        expect(policy).toContain("(select auth.uid()) = user_id");
      }
    }
  });

  it("prevents food logs from referencing another user's custom food", () => {
    expect(migration).toMatch(
      /foreign key \(food_item_id, user_id\)\s+references public\.food_items \(id, user_id\)/i,
    );
  });
});
