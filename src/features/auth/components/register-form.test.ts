import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(process.cwd(), "src", "features", "auth", "components", "register-form.tsx"),
  "utf8",
);

describe("registration form retries", () => {
  it("clears a prior verification confirmation before retrying signup", () => {
    const handlerStart = source.indexOf("async function onSubmit(");
    const handlerEnd = source.indexOf("\n  return (", handlerStart);
    const onSubmit = source.slice(handlerStart, handlerEnd);

    const feedbackReset = onSubmit.indexOf('setFeedback("");');
    const registeredReset = onSubmit.indexOf("setRegistered(false);");
    const requestStart = onSubmit.indexOf("try {");
    const signUp = onSubmit.indexOf("auth.signUp(");

    expect(handlerStart).toBeGreaterThanOrEqual(0);
    expect(handlerEnd).toBeGreaterThan(handlerStart);
    expect(feedbackReset).toBeGreaterThanOrEqual(0);
    expect(registeredReset).toBeGreaterThan(feedbackReset);
    expect(requestStart).toBeGreaterThan(registeredReset);
    expect(signUp).toBeGreaterThan(requestStart);
  });
});
