import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const page = readFileSync(
  join(process.cwd(), "src", "app", "(app)", "settings", "profile", "page.tsx"),
  "utf8",
);

describe("profile target history feedback", () => {
  it("announces a failed target-history load as an alert", () => {
    const errorBranch = page.match(/history\.error\s*\?\s*\([\s\S]*?Target history could not be loaded\.[\s\S]*?\)/)?.[0];

    expect(errorBranch).toContain('role="alert"');
  });
});
