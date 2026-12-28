import { describe, expect, it } from "vitest";

import {
  resolveTheme,
  themeColorForPreference,
  updateThemeColorMeta,
} from "@/components/theme/theme-provider";

describe("theme preference resolution", () => {
  it("matches the browser chrome color to each selected app theme", () => {
    expect(themeColorForPreference("blue")).toBe("#F2F7FF");
    expect(themeColorForPreference("wellness")).toBe("#F9FBF8");
    expect(themeColorForPreference("dark")).toBe("#0B1424");
  });
  it("updates the browser theme color meta tag when a theme is selected", () => {
    let color = "";
    const meta = {
      setAttribute(name: string, value: string) {
        if (name === "content") color = value;
      },
    };

    updateThemeColorMeta(meta, "dark");

    expect(color).toBe("#0B1424");
  });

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
