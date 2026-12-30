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
});
