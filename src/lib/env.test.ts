import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getSupabasePublicEnv,
  readSupabasePublicEnv,
  SupabaseConfigurationError,
} from "@/lib/env";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Supabase public environment validation", () => {
  it("prefers the publishable key", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      "sb_publishable_public-key",
    );
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "legacy-key");

    expect(getSupabasePublicEnv()).toEqual({
      url: "https://project.supabase.co",
      key: "sb_publishable_public-key",
    });
  });

  it("accepts the legacy anon key when no publishable key is set", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "legacy-public-key");

    expect(getSupabasePublicEnv().key).toBe("legacy-public-key");
  });

  it("reports missing configuration without inventing credentials", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");

    expect(readSupabasePublicEnv()).toMatchObject({
      configured: false,
      missing: expect.arrayContaining(["NEXT_PUBLIC_SUPABASE_URL"]),
    });
    expect(() => getSupabasePublicEnv()).toThrow(
      SupabaseConfigurationError,
    );
  });

  it("rejects Supabase secret keys from public environment variables", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      "sb_secret_do-not-use",
    );
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");

    expect(readSupabasePublicEnv()).toMatchObject({
      configured: false,
      error: expect.stringContaining("secret key"),
    });
  });

  it("rejects legacy service-role JWTs from public environment variables", () => {
    const serviceRolePayload = btoa(JSON.stringify({ role: "service_role" }));
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      `header.${serviceRolePayload}.signature`,
    );
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");

    expect(readSupabasePublicEnv()).toMatchObject({
      configured: false,
      error: expect.stringContaining("secret key"),
    });
  });
});
