import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const profileMigration = readFileSync(
  "supabase/migrations/20261106190000_profile_goals_onboarding.sql",
  "utf8",
);
const checkinMigration = readFileSync(
  "supabase/migrations/20261106230000_weekly_body_progress_checkins.sql",
  "utf8",
);
const databaseTypes = readFileSync("src/types/database.ts", "utf8");
const generatedTypeBySqlType: Record<string, string> = {
  date: "string",
  integer: "number",
  jsonb: "Json",
  numeric: "number",
  smallint: "number",
  text: "string",
  uuid: "string",
};

const profileAndCheckinRpcs = [
  { migration: profileMigration, name: "save_profile_and_goals" },
  { migration: checkinMigration, name: "create_body_progress_checkin" },
  { migration: checkinMigration, name: "update_body_progress_checkin" },
  { migration: checkinMigration, name: "delete_body_progress_checkin" },
];

describe("profile and check-in RPC migration contract", () => {
  it("keeps required definer RPCs scoped to the authenticated caller", () => {
    for (const { migration, name } of profileAndCheckinRpcs) {
      const definition = migration.match(
        new RegExp(`create or replace function public\\.${name}\\([\\s\\S]*?\\n\\$\\$;`, "i"),
      )?.[0] ?? "";

      expect(definition).toMatch(/security definer\s+set search_path = ''/i);
      expect(definition).toContain("v_user_id uuid := auth.uid();");
      expect(definition).toMatch(/if v_user_id is null[\s\S]*?Authentication is required/i);
      expect(migration).toMatch(
        new RegExp(`revoke all on function public\\.${name}\\([\\s\\S]*?\\)\\s*from public, anon`, "i"),
      );
      expect(migration).toMatch(
        new RegExp(`grant execute on function public\\.${name}\\([\\s\\S]*?\\)\\s*to authenticated`, "i"),
      );
    }
  });

  it("keeps SQL signatures aligned with generated RPC argument and return types", () => {
    for (const { migration, name } of profileAndCheckinRpcs) {
      const sqlSignature = migration.match(
        new RegExp(
          `create or replace function public\\.${name}\\(([\\s\\S]*?)\\)\\s*returns\\s+(void|uuid)`,
          "i",
        ),
      );
      const rpcTypes = databaseTypes.match(
        new RegExp(
          `\\b${name}:\\s*\\{\\s*Args:\\s*\\{([\\s\\S]*?)\\};\\s*Returns:\\s*([^;]+);`,
        ),
      );

      expect(sqlSignature, `${name} SQL signature`).not.toBeNull();
      expect(rpcTypes, `${name} generated RPC type`).not.toBeNull();
      if (!sqlSignature || !rpcTypes) continue;

      const sqlArgumentTypes = Object.fromEntries(
        sqlSignature[1].split(",").map((argument) => {
          const [argumentName, sqlType] = argument.trim().split(/\s+/);
          return [argumentName, generatedTypeBySqlType[sqlType.toLowerCase()]];
        }),
      );
      const typedArgumentTypes = Object.fromEntries(
        Array.from(
          rpcTypes[1].matchAll(/\b(p_[a-z0-9_]+):\s*([^;,\n}]+)/g),
          ([, argumentName, argumentType]) => [
            argumentName,
            argumentType.replace(/\s*\|\s*null/g, "").trim(),
          ],
        ),
      );
      const typedReturn = sqlSignature[2].toLowerCase() === "void" ? "undefined" : "string";

      expect(typedArgumentTypes, `${name} argument names and types`).toEqual(sqlArgumentTypes);
      expect(rpcTypes[2].trim(), `${name} return type`).toBe(typedReturn);
    }
  });
});
