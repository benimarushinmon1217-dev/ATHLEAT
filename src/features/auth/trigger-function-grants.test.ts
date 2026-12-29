import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync("supabase/migrations/20261229130000_restrict_auth_trigger_rpc.sql", "utf8");

describe("auth trigger function grants", () => {
  it("keeps the signup SECURITY DEFINER function unavailable to API roles without replacing its trigger", () => {
    expect(migration).toMatch(/revoke all on function public\.handle_new_user\(\) from public, anon, authenticated/i);
    expect(migration).not.toMatch(/create\s+or\s+replace\s+trigger|drop\s+trigger/i);
  });
});
