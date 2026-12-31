import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const migrationsDirectory = join(process.cwd(), "supabase", "migrations");
const migrationSource = readdirSync(migrationsDirectory)
  .filter((name) => name.endsWith(".sql"))
  .sort()
  .map((name) => readFileSync(join(migrationsDirectory, name), "utf8"))
  .join("\n");
const functionStarts = [
  ...migrationSource.matchAll(
    /\bcreate\s+(?:or\s+replace\s+)?function\s+([a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*)\s*\(/gi,
  ),
];

const securityDefinerFunctions = functionStarts.flatMap((start, index) => {
  const startIndex = start.index ?? 0;
  const nextFunctionIndex = functionStarts[index + 1]?.index ?? migrationSource.length;
  const functionSql = migrationSource.slice(startIndex, nextFunctionIndex);
  const bodyDelimiter = functionSql.match(/\bas\s+\$(?:\$|[a-z_][a-z0-9_]*\$)/i);
  if (!bodyDelimiter?.index) return [];

  const header = functionSql.slice(0, bodyDelimiter.index);
  if (!/security\s+definer/i.test(header)) return [];

  return [{ name: start[1], header }];
});
const expectedDefinerFunctions = [
  "athleat_private.consume_ai_quota",
  "athleat_private.start_scheduled_workout",
  "public.cancel_account_deletion",
  "public.create_body_progress_checkin",
  "public.delete_body_progress_checkin",
  "public.handle_new_user",
  "public.purge_due_account_deletions",
  "public.request_account_deletion",
  "public.save_profile_and_goals",
  "public.update_body_progress_checkin",
] as const;

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

describe("security definer migration inventory", () => {
  it("keeps the reviewed inventory synchronized with migration source", () => {
    expect(securityDefinerFunctions.map(({ name }) => name).sort()).toEqual(
      [...expectedDefinerFunctions].sort(),
    );
  });

  it("pins an empty search_path and revokes public and anonymous execute for every definer", () => {
    expect(securityDefinerFunctions.length).toBeGreaterThan(0);

    for (const { name, header } of securityDefinerFunctions) {
      expect(header, `${name} must pin an empty search_path`).toMatch(
        /set\s+search_path\s*=\s*''/i,
      );

      const revokeStart = migrationSource.search(
        new RegExp(
          `revoke\\s+(?:all|execute)\\s+on\\s+function\\s+${escapeRegExp(name)}\\s*\\(`,
          "i",
        ),
      );
      expect(revokeStart, `${name} must have an explicit execute revoke`).toBeGreaterThanOrEqual(0);

      const statementEnd = migrationSource.indexOf(";", revokeStart);
      expect(statementEnd, `${name} revoke must terminate`).toBeGreaterThan(revokeStart);
      const revoke = migrationSource.slice(revokeStart, statementEnd + 1);
      expect(revoke, `${name} must revoke from PUBLIC`).toMatch(/\bfrom\s+[^;]*\bpublic\b/i);
      expect(revoke, `${name} must revoke from anon`).toMatch(/\bfrom\s+[^;]*\banon\b/i);
    }
  });
});
