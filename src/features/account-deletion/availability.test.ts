import { describe, expect, it } from "vitest";
import { isAccountDeletionPurgeConfigured } from "./availability";

describe("account deletion purge availability", () => {
  it("requires a scheduled purge acknowledgement and both server-only credentials", () => {
    expect(isAccountDeletionPurgeConfigured({})).toBe(false);
    expect(
      isAccountDeletionPurgeConfigured({
        ATHLEAT_ACCOUNT_PURGE_SCHEDULED: "true",
        ATHLEAT_ACCOUNT_PURGE_SECRET: "configured",
      }),
    ).toBe(false);
    expect(
      isAccountDeletionPurgeConfigured({
        ATHLEAT_ACCOUNT_PURGE_SCHEDULED: "true",
        ATHLEAT_ACCOUNT_PURGE_SECRET: "configured",
        SUPABASE_SERVICE_ROLE_KEY: "   ",
      }),
    ).toBe(false);
    expect(
      isAccountDeletionPurgeConfigured({
        ATHLEAT_ACCOUNT_PURGE_SCHEDULED: "false",
        ATHLEAT_ACCOUNT_PURGE_SECRET: "configured",
        SUPABASE_SERVICE_ROLE_KEY: "service-key",
      }),
    ).toBe(false);
    expect(
      isAccountDeletionPurgeConfigured({
        ATHLEAT_ACCOUNT_PURGE_SCHEDULED: " TRUE ",
        ATHLEAT_ACCOUNT_PURGE_SECRET: "configured",
        SUPABASE_SERVICE_ROLE_KEY: "service-key",
      }),
    ).toBe(false);
    expect(
      isAccountDeletionPurgeConfigured({
        ATHLEAT_ACCOUNT_PURGE_SCHEDULED: "true",
        ATHLEAT_ACCOUNT_PURGE_SECRET: " configured ",
        SUPABASE_SERVICE_ROLE_KEY: " service-key ",
      }),
    ).toBe(true);
  });
});
