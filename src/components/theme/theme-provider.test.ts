import { describe, expect, it, vi } from "vitest";

import {
  resolveTheme,
  subscribeToThemeChanges,
  themeColorForPreference,
  themeStorageKey,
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

  it("syncs cross-tab theme changes and preserves same-tab notifications", () => {
    const listeners = new Map<string, EventListenerOrEventListenerObject>();
    const fakeWindow = {
      addEventListener: vi.fn(
        (type: string, listener: EventListenerOrEventListenerObject) =>
          listeners.set(type, listener),
      ),
      removeEventListener: vi.fn((type: string) => listeners.delete(type)),
    };
    const root = {
      dataset: {} as Record<string, string>,
      classList: { toggle: vi.fn() },
    };
    vi.stubGlobal("window", fakeWindow);
    vi.stubGlobal("document", { documentElement: root });
    const onChange = vi.fn();

    try {
      const unsubscribe = subscribeToThemeChanges(onChange);
      const storageListener = listeners.get("storage");
      const localListener = listeners.get("athleat-theme-change");
      expect(typeof storageListener).toBe("function");
      expect(typeof localListener).toBe("function");
      if (typeof storageListener !== "function" || typeof localListener !== "function") {
        throw new Error("Theme change listeners were not registered.");
      }

      storageListener({ key: "another-app-setting", newValue: "dark" } as StorageEvent);
      expect(onChange).not.toHaveBeenCalled();
      expect(root.dataset.themePreference).toBeUndefined();

      storageListener({ key: themeStorageKey, newValue: "dark" } as StorageEvent);
      expect(root.dataset.themePreference).toBe("dark");
      expect(root.classList.toggle).toHaveBeenCalledWith("dark", true);
      expect(onChange).toHaveBeenCalledTimes(1);

      storageListener({ key: themeStorageKey, newValue: "invalid" } as StorageEvent);
      expect(root.dataset.themePreference).toBe("blue");
      expect(root.classList.toggle).toHaveBeenCalledWith("dark", false);
      expect(onChange).toHaveBeenCalledTimes(2);

      storageListener({ key: null, newValue: null } as StorageEvent);
      expect(root.dataset.themePreference).toBe("blue");
      expect(onChange).toHaveBeenCalledTimes(3);

      localListener(new Event("athleat-theme-change"));
      expect(onChange).toHaveBeenCalledTimes(4);

      unsubscribe();
      expect(listeners.size).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
