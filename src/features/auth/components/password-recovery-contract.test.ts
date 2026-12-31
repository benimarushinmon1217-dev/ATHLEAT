import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const readSource = (filename: string) => readFileSync(
  join(process.cwd(), "src", "features", "auth", "components", filename),
  "utf8",
);

const forgotSource = readSource("forgot-password-form.tsx");
const resetSource = readSource("reset-password-form.tsx");

describe("password recovery form contracts", () => {
  it("clears prior forgot-password feedback and uses an enumeration-safe confirmation", () => {
    const handlerStart = forgotSource.indexOf("async function onSubmit(");
    const handlerEnd = forgotSource.indexOf("\n  return (", handlerStart);
    const handler = forgotSource.slice(handlerStart, handlerEnd);

    expect(handler).toContain('setFeedback("");');
    expect(handler).toContain("setSent(false);");
    expect(handler).toContain("resetPasswordForEmail(values.email");
    expect(handler).toContain('encodeURIComponent("/reset-password")');
    expect(handler).toContain("setFeedback(getAuthErrorMessage(error))");
    expect(handler).toContain("setSent(true);");
    expect(forgotSource).toContain("If an account matches that email, a password reset link is on its way.");
  });

  it("updates the password before redirecting and reports rejected updates", () => {
    const handlerStart = resetSource.indexOf("async function onSubmit(");
    const handlerEnd = resetSource.indexOf("\n  return (", handlerStart);
    const handler = resetSource.slice(handlerStart, handlerEnd);
    const update = handler.indexOf("supabase.auth.updateUser(");
    const errorBranch = handler.indexOf("if (error)");
    const redirect = handler.indexOf('router.replace("/")');

    expect(handler).toContain('setFeedback("");');
    expect(update).toBeGreaterThanOrEqual(0);
    expect(errorBranch).toBeGreaterThan(update);
    expect(handler.indexOf("setFeedback(getAuthErrorMessage(error))", errorBranch)).toBeGreaterThan(errorBranch);
    expect(redirect).toBeGreaterThan(errorBranch);
    expect(handler.indexOf("return;", errorBranch)).toBeGreaterThan(errorBranch);
    expect(redirect).toBeGreaterThan(handler.indexOf("return;", errorBranch));
  });
});
