import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20261229160000_restrict_public_table_ddl_privileges.sql",
  "utf8",
);

describe("public table privilege migration", () => {
  it("removes only table-management grants from client roles on current and future tables", () => {
    expect(migration).toMatch(
      /revoke\s+truncate,\s*references,\s*trigger,\s*maintain\s+on all tables in schema public\s+from public, anon, authenticated/i,
    );
    expect(migration).toMatch(
      /alter default privileges for role postgres in schema public\s+revoke\s+truncate,\s*references,\s*trigger,\s*maintain\s+on tables from public, anon, authenticated/i,
    );
    expect(migration).not.toMatch(/revoke\s+(?:all|select|insert|update|delete)\b/i);
    expect(migration).not.toContain("service_role");
  });
});
