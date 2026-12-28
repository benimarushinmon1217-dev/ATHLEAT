import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("root layout scroll behavior", () => {
  it("lets Next.js reset smooth scrolling during route transitions", () => {
    const source = readFileSync(join(process.cwd(), "src", "app", "layout.tsx"), "utf8");

    expect(source).toContain('data-scroll-behavior="smooth"');
  });
});
