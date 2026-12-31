import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const rootLayoutSource = readFileSync(join(process.cwd(), "src", "app", "layout.tsx"), "utf8");

function getThemeBootstrapScript() {
  const match = rootLayoutSource.match(/__html:\s*`([^`]*)`/);
  if (!match?.[1]) throw new Error("The root theme bootstrap script was not found.");
  return match[1];
}

function runThemeBootstrap(storedPreference: string | null, systemPrefersDark = false) {
  const root = {
    dataset: { theme: "blue", themePreference: "blue" },
    classList: {
      dark: false,
      toggle(name: string, enabled: boolean) {
        if (name === "dark") this.dark = enabled;
      },
    },
  };
  runInNewContext(getThemeBootstrapScript(), {
    localStorage: { getItem: (key: string) => key === "athleat-theme" ? storedPreference : null },
    matchMedia: () => ({ matches: systemPrefersDark }),
    document: { documentElement: root },
  });
  return root;
}

describe("root layout scroll behavior", () => {
  it("lets Next.js reset smooth scrolling during route transitions", () => {
    const source = readFileSync(join(process.cwd(), "src", "app", "layout.tsx"), "utf8");

    expect(source).toContain('data-scroll-behavior="smooth"');
  });

  it("registers the offline fallback worker through the root layout", () => {
    const source = readFileSync(join(process.cwd(), "src", "app", "layout.tsx"), "utf8");
    const registration = readFileSync(
      join(process.cwd(), "src", "components", "layout", "service-worker-registration.tsx"),
      "utf8",
    );

    expect(source).toContain("<ServiceWorkerRegistration />");
    expect(registration).toContain('navigator.serviceWorker.register("/service-worker.js")');
    expect(registration).toContain('process.env.NODE_ENV !== "production"');
  });
});

describe("root theme bootstrap", () => {
  it.each([
    [null, false, "blue"],
    ["blue", true, "blue"],
    ["wellness", false, "wellness"],
    ["dark", false, "dark"],
    ["light", true, "blue"],
    ["system", true, "dark"],
    ["system", false, "blue"],
    ["unexpected", true, "blue"],
  ] as const)("resolves stored preference %s before hydration", (stored, systemDark, expected) => {
    const root = runThemeBootstrap(stored, systemDark);

    expect(root.dataset.theme).toBe(expected);
    expect(root.dataset.themePreference).toBe(expected);
    expect(root.classList.dark).toBe(expected === "dark");
  });

  it("keeps the default theme when local storage is unavailable", () => {
    const root = {
      dataset: { theme: "blue", themePreference: "blue" },
      classList: { toggle: () => undefined },
    };

    runInNewContext(getThemeBootstrapScript(), {
      localStorage: { getItem: () => { throw new Error("storage unavailable"); } },
      matchMedia: () => ({ matches: true }),
      document: { documentElement: root },
    });

    expect(root.dataset).toEqual({ theme: "blue", themePreference: "blue" });
  });
});
