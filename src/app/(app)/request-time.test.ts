import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const routeFiles = [
  "page.tsx",
  "nutrition/page.tsx",
  "workouts/page.tsx",
  "progress/page.tsx",
  "calendar/page.tsx",
] as const;

describe("authenticated route request time", () => {
  it.each(routeFiles)("uses the authenticated request boundary in %s", (route) => {
    const source = readFileSync(
      join(process.cwd(), "src", "app", "(app)", route),
      "utf8",
    );

    expect(source).toContain("AuthenticatedPageBoundary");
    expect(source).toContain("getAuthenticatedUser");
    expect(source).not.toContain("connection()");
  });
});
