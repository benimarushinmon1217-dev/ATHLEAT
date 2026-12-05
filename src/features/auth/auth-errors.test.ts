import { describe, expect, it } from "vitest";

import { getAuthErrorMessage } from "@/features/auth/auth-errors";
import { SupabaseConfigurationError } from "@/lib/env";

describe("getAuthErrorMessage", () => {
  it("maps Supabase authentication error codes to safe feedback", () => {
    expect(getAuthErrorMessage({ code: "invalid_credentials" })).toContain(
      "could not be verified",
    );
    expect(getAuthErrorMessage({ code: "email_not_confirmed" })).toContain(
      "Confirm your email",
    );
    expect(getAuthErrorMessage({ code: "over_request_rate_limit" })).toContain(
      "Too many requests",
    );
  });

  it("does not expose unknown provider error text", () => {
    expect(
      getAuthErrorMessage({ code: "unexpected", message: "private details" }),
    ).not.toContain("private details");
    expect(getAuthErrorMessage(new Error("network failed"))).toContain(
      "couldn’t complete",
    );
  });

  it("clearly explains missing Supabase setup", () => {
    expect(
      getAuthErrorMessage(
        new SupabaseConfigurationError("Supabase is not configured."),
      ),
    ).toBe("Supabase is not configured.");
  });
});
