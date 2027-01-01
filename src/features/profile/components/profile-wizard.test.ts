import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(process.cwd(), "src", "features", "profile", "components", "profile-wizard.tsx"),
  "utf8",
).replace(/\r\n/g, "\n");

describe("profile wizard step navigation", () => {
  it("converts height and both weights through the shared precision-safe helper", () => {
    const changeMeasurementSystem = source.slice(
      source.indexOf("function changeMeasurementSystem("),
      source.indexOf("async function onSubmit(", source.indexOf("function changeMeasurementSystem(")),
    );

    expect(changeMeasurementSystem).toContain(
      'convertProfileMeasurementInput(current.height, "height", unit, nextUnit)',
    );
    expect(changeMeasurementSystem).toContain("current.currentWeight,");
    expect(changeMeasurementSystem).toContain("current.targetWeight,");
  });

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

  it("locks profile fields while step validation or profile saving is pending", () => {
    expect(source).toContain(
      "<fieldset\n            disabled={isContinuing || isPending || form.formState.isSubmitting}",
    );
    expect(source).toContain('aria-label="Profile and goals"');
    expect(source).toContain("disabled={isContinuing || isPending || form.formState.isSubmitting}");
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
