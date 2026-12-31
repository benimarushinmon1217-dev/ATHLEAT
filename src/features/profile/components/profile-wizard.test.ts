import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(process.cwd(), "src", "features", "profile", "components", "profile-wizard.tsx"),
  "utf8",
);

describe("profile wizard step navigation", () => {
  it("locks asynchronous validation against repeated Continue activations", () => {
    const continueStep = source.slice(
      source.indexOf("async function continueStep()"),
      source.indexOf("function changeMeasurementSystem(", source.indexOf("async function continueStep()")),
    );

    expect(continueStep).toMatch(/if \(continueLock\.current\) return;/);
    expect(continueStep).toMatch(/continueLock\.current = true;/);
    expect(continueStep).toMatch(/finally\s*\{\s*continueLock\.current = false;/);
    expect(source).toMatch(/disabled=\{isContinuing \|\| isPending/);
    expect(source).toMatch(/aria-live="polite"[\s\S]*aria-atomic="true"/);
  });

  it("shows retry feedback for a rejected save inside the pending transition", () => {
    const onSubmit = source.slice(
      source.indexOf("async function onSubmit("),
      source.indexOf("function displayWeight(", source.indexOf("async function onSubmit(")),
    );

    expect(onSubmit).toContain("startTransition(async () => {");
    expect(onSubmit).toContain("await runProfileSaveSafely(() =>");
    expect(onSubmit).toContain("saveProfileAndGoals(formValues)");
    expect(onSubmit).toContain("if (!result.ok) {");
    expect(onSubmit).toContain("setFeedback(result.error");
  });
});
