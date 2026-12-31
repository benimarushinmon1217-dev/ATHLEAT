import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const styles = readFileSync(join(root, "src", "app", "globals.css"), "utf8");
const authPage = readFileSync(
  join(root, "src", "features", "auth", "components", "auth-page.tsx"),
  "utf8",
);
const authFields = readFileSync(
  join(root, "src", "features", "auth", "components", "auth-fields.tsx"),
  "utf8",
);
const submitButton = readFileSync(
  join(root, "src", "features", "auth", "components", "submit-button.tsx"),
  "utf8",
);
const authForms = ["login-form.tsx", "register-form.tsx", "forgot-password-form.tsx"].map(
  (file) =>
    readFileSync(join(root, "src", "features", "auth", "components", file), "utf8"),
);

type Theme = "blue" | "dark" | "wellness";

function rule(selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = styles.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`));
  if (!match) throw new Error(`Missing CSS rule ${selector}`);
  return match[1];
}

function token(theme: Theme, name: string) {
  return resolveToken(theme, name, new Set());
}

function resolveToken(theme: Theme, name: string, seen: Set<string>): string {
  if (seen.has(name)) throw new Error(`Circular CSS color token ${name}`);
  seen.add(name);
  const rules = [rule(":root")];
  if (theme === "dark") rules.push(rule(':root[data-theme="dark"]'));
  if (theme === "wellness") rules.push(rule(':root[data-theme="wellness"]'));
  let value: string | undefined;
  for (const declaration of rules) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    value = declaration.match(new RegExp(`${escaped}:\\s*([^;]+);`))?.[1]?.trim() ?? value;
  }
  if (!value) throw new Error(`Missing color token ${name} for ${theme}`);
  const reference = value.match(/^var\((--[\w-]+)\)$/)?.[1];
  return reference ? resolveToken(theme, reference, seen) : value;
}

function rgb(hex: string) {
  const digits = hex.slice(1);
  const full = digits.length === 3 ? [...digits].map((digit) => `${digit}${digit}`).join("") : digits;
  return [0, 2, 4].map((index) => Number.parseInt(full.slice(index, index + 2), 16) / 255);
}

function luminance(hex: string) {
  const [red, green, blue] = rgb(hex).map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}

function contrastRatio(first: string, second: string) {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter! + 0.05) / (darker! + 0.05);
}

function mixWithWhite(hex: string, amount: number) {
  return `#${rgb(hex).map((channel) => Math.round((channel * amount + 1 - amount) * 255).toString(16).padStart(2, "0")).join("")}`;
}

describe("auth theme contrast", () => {
  it("uses dark text and focus indicators on the white auth surface", () => {
    expect(authPage).toContain("text-midnight");
    expect(authPage).not.toContain("text-electric");
    expect(authPage).toContain("focus-visible:ring-ring");
    expect(authPage).toContain("text-foreground");
    expect(authFields).toContain("focus:border-midnight");
    expect(authFields).toContain("focus-visible:ring-midnight");
    expect(authFields).toContain("text-red-700");
    expect(authFields).toContain("aria-invalid:border-red-700");
    expect(authFields).not.toContain("focus:border-electric");
    expect(authFields).not.toContain("focus-visible:ring-electric");
    for (const form of authForms) {
      expect(form).toContain("text-midnight");
      expect(form).toContain("focus-visible:ring-midnight");
      expect(form).not.toContain("text-electric");
    }
  });

  it("uses theme foreground/background pairs that meet contrast thresholds", () => {
    for (const theme of ["blue", "dark", "wellness"] as const) {
      const darkText = token(theme, "--athleat-midnight");
      const buttonBackground = token(theme, "--primary");
      const buttonText = token(theme, "--primary-foreground");
      const pageBackground = token(theme, "--background");
      const pageText = token(theme, "--foreground");
      const pageRing = token(theme, "--ring");

      expect(contrastRatio(darkText, "#ffffff"), `${theme} auth text`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(buttonText, buttonBackground), `${theme} auth button`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(buttonText, mixWithWhite(buttonBackground, 0.9)), `${theme} hovered auth button`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(darkText, "#ffffff"), `${theme} keyboard focus ring`).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(pageText, pageBackground), `${theme} auth brand text`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(pageRing, pageBackground), `${theme} auth brand focus ring`).toBeGreaterThanOrEqual(3);
    }
    expect(contrastRatio("#b91c1c", "#ffffff"), "auth validation text").toBeGreaterThanOrEqual(4.5);
  });

  it("uses semantic primary button colors with a high-contrast focus ring", () => {
    expect(submitButton).toContain("bg-primary");
    expect(submitButton).toContain("text-primary-foreground");
    expect(submitButton).toContain("hover:bg-primary/90");
    expect(submitButton).toContain("focus-visible:ring-midnight");
    expect(submitButton).not.toContain("bg-electric text-white");
  });
});
