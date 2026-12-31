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

describe("login submission recovery", () => {
  it("clears stale callback feedback before attempting authentication", () => {
    const handlerStart = loginFormSource.indexOf("async function onSubmit(");
    const handlerEnd = loginFormSource.indexOf("\n  return (", handlerStart);
    const handler = loginFormSource.slice(handlerStart, handlerEnd);

    expect(loginFormSource).toContain("We couldn’t verify that email link.");
    expect(handler.indexOf('setFeedback("");')).toBeGreaterThanOrEqual(0);
    expect(handler.indexOf('setFeedback("");')).toBeLessThan(handler.indexOf("try {"));
    expect(handler).toContain("supabase.auth.signInWithPassword(values)");
  });

  it("keeps failed sign-ins on the form and redirects only after success", () => {
    const handlerStart = loginFormSource.indexOf("async function onSubmit(");
    const handlerEnd = loginFormSource.indexOf("\n  return (", handlerStart);
    const handler = loginFormSource.slice(handlerStart, handlerEnd);
    const errorBranch = handler.indexOf("if (error)");
    const feedback = handler.indexOf("setFeedback(getAuthErrorMessage(error))", errorBranch);
    const errorReturn = handler.indexOf("return;", errorBranch);
    const redirect = handler.indexOf("router.replace(nextPath)");

    expect(feedback).toBeGreaterThan(errorBranch);
    expect(errorReturn).toBeGreaterThan(feedback);
    expect(redirect).toBeGreaterThan(errorReturn);
    expect(handler).toContain("catch (error)");
    expect(handler).toContain("setFeedback(getAuthErrorMessage(error));");
  });
});
