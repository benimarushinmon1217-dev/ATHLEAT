import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(process.cwd(), "src", "components", "layout", "app-shell.tsx"),
  "utf8",
);

describe("application shell during onboarding", () => {
  it("keeps brand and logout while hiding navigation destinations", () => {
    expect(source).toContain('const isOnboarding = pathname === "/onboarding";');
    expect(source).toContain("{!isOnboarding && <Navigation />}");
    expect(source).toContain("{!isOnboarding && <Navigation mobile />}");
    expect(source).toContain("<Brand />");
    expect(source).toContain("<LogoutButton compact />");
  });
});
