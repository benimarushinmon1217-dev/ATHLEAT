import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const loginFormSource = readFileSync(
  join(process.cwd(), "src", "features", "auth", "components", "login-form.tsx"),
  "utf8",
);
const passwordFieldSource = readFileSync(
  join(process.cwd(), "src", "features", "auth", "components", "auth-fields.tsx"),
  "utf8",
);

describe("login password guidance", () => {
  it("uses neutral sign-in copy while new-password fields keep their length hint", () => {
    const loginPasswordField = loginFormSource.match(
      /<PasswordField\b[\s\S]*?placeholder="Enter your password"[\s\S]*?\/>/,
    );

    expect(loginPasswordField).not.toBeNull();
    expect(passwordFieldSource).toContain('placeholder = "At least 8 characters"');
  });
});
