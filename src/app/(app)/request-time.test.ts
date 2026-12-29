import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const routeFiles = [
  "page.tsx",
  "nutrition/page.tsx",
  "workouts/page.tsx",
  "progress/page.tsx",
  "calendar/page.tsx",
  "settings/profile/page.tsx",
] as const;

describe("authenticated route request time", () => {
  it("defers authenticated server rendering until the request inside Suspense", () => {
    const source = readFileSync(
      join(process.cwd(), "src", "components", "layout", "authenticated-page-boundary.tsx"),
      "utf8",
    );

    expect(source).toContain("<Suspense fallback={<AppLoading />}");
    expect(source).toContain("<RequestTimeContent>{children}</RequestTimeContent>");
    expect(source).toContain("await connection()");
  });

  it("keeps the shared authentication check inside a Suspense boundary", () => {
    const source = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "layout.tsx"),
      "utf8",
    );

    expect(source).toContain("<AuthenticatedPageBoundary>");
    expect(source).toContain("<AuthenticatedAppShell>{children}</AuthenticatedAppShell>");
    expect(source).toContain("async function AuthenticatedAppShell");
  });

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
