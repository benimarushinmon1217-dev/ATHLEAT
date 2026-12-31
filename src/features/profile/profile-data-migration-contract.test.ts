import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const profileCreation = readFileSync(
  "supabase/migrations/20261106170000_create_profiles.sql",
  "utf8",
);
const profileGoals = readFileSync(
  "supabase/migrations/20261106190000_profile_goals_onboarding.sql",
  "utf8",
);
const historyTables = ["body_measurements", "goals", "daily_targets"] as const;

describe("profile and goal table migration contract", () => {
  it("leaves profile writes behind the authenticated SECURITY DEFINER RPC", () => {
    expect(profileCreation).toContain("grant select, insert, update on public.profiles to authenticated");
    expect(profileGoals).toMatch(
      /revoke insert, update, delete on table public\.profiles from authenticated;\s+grant select on table public\.profiles to authenticated/i,
    );
  });

  it("keeps measurement and target history readable only by its owner", () => {
    for (const table of historyTables) {
      expect(profileGoals).toMatch(
        new RegExp(`alter table public\\.${table} enable row level security`, "i"),
      );
      expect(profileGoals).toMatch(
        new RegExp(`revoke all on table public\\.${table} from anon, public`, "i"),
      );
      expect(profileGoals).toMatch(
        new RegExp(`grant select on table public\\.${table} to authenticated`, "i"),
      );
      expect(profileGoals).not.toMatch(
        new RegExp(`grant\\s+(?:insert|update|delete|all)\\b[^;]*on table public\\.${table}`, "i"),
      );
      const policy = profileGoals.match(
        new RegExp(`create policy [^;]*?on public\\.${table}\\s+for select[\\s\\S]*?;`, "i"),
      )?.[0] ?? "";
      expect(policy).toContain("to authenticated");
      expect(policy).toContain("(select auth.uid()) = user_id");
    }
  });
});
