import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/features/auth/schemas";

describe("authentication form schemas", () => {
  it("requires a valid email and a non-empty login password", () => {
    expect(
      loginSchema.safeParse({ email: "athlete@example.com", password: "pass" })
        .success,
    ).toBe(true);
    expect(
      loginSchema.safeParse({ email: "not-an-email", password: "" }).success,
    ).toBe(false);
  });

  it("requires valid email for password reset", () => {
    expect(
      forgotPasswordSchema.safeParse({ email: "athlete@example.com" }).success,
    ).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: "" }).success).toBe(false);
  });

  it("enforces minimum password length and matching confirmation", () => {
    expect(
      registerSchema.safeParse({
        email: "athlete@example.com",
        password: "strong-pass-1",
        confirmPassword: "strong-pass-1",
      }).success,
    ).toBe(true);
    expect(
      registerSchema.safeParse({
        email: "athlete@example.com",
        password: "short",
        confirmPassword: "short",
      }).success,
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({
        password: "strong-pass-1",
        confirmPassword: "different-pass",
      }).success,
    ).toBe(false);
  });

  it("keeps local Supabase Auth at least as strict as the password forms", () => {
    const config = readFileSync(
      join(process.cwd(), "supabase", "config.jsonc"),
      "utf8",
    );
    const configuredMinimum = config.match(/"minimum_password_length"\s*:\s*(\d+)/)?.[1];

    expect(Number(configuredMinimum)).toBeGreaterThanOrEqual(8);
  });
});
