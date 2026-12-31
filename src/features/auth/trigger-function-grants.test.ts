import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const creationMigration = readFileSync("supabase/migrations/20261106170000_create_profiles.sql", "utf8");
const migration = readFileSync("supabase/migrations/20261229130000_restrict_auth_trigger_rpc.sql", "utf8");

describe("auth trigger function grants", () => {
  it("keeps the signup trigger function pinned to an empty search path", () => {
    const definition = creationMigration.match(
      /create function public\.handle_new_user\(\)[\s\S]*?\$\$;/i,
    )?.[0] ?? "";

    expect(definition).toMatch(/returns trigger\s+language plpgsql\s+security definer\s+set search_path = ''/i);
    expect(definition).toContain("insert into public.profiles (id)");
    expect(definition).toMatch(/values \(new\.id\)[\s\S]*?on conflict \(id\) do nothing/i);
    expect(creationMigration).toMatch(
      /create trigger on_auth_user_created\s+after insert on auth\.users\s+for each row execute function public\.handle_new_user\(\);/i,
    );
  });

  it("keeps the signup SECURITY DEFINER function unavailable to API roles without replacing its trigger", () => {
    expect(migration).toMatch(/revoke all on function public\.handle_new_user\(\) from public, anon, authenticated/i);
    expect(migration).not.toMatch(/create\s+or\s+replace\s+trigger|drop\s+trigger/i);
  });
});
