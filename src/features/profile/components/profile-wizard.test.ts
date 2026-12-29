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
});
