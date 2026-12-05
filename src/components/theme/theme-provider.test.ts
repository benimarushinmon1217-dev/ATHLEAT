import { describe, expect, it } from "vitest";

import { resolveTheme } from "@/components/theme/theme-provider";

describe("theme preference resolution", () => {
  it("uses ATHLEAT Blue by default for new users", () => {
    expect(resolveTheme(null, false)).toBe("blue");
  });

  it("honors each explicit theme selection over the system setting", () => {
    expect(resolveTheme("blue", true)).toBe("blue");
    expect(resolveTheme("wellness", true)).toBe("wellness");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("migrates a previous system-default choice without adding a fourth theme", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("blue");
    expect(resolveTheme("light", true)).toBe("blue");
  });
});
