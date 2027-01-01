import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "./manifest";

const layoutSource = readFileSync(join(process.cwd(), "src", "app", "layout.tsx"), "utf8");

describe("ATHLEAT application manifest", () => {
  it("serves a standalone app with the declared raster icon dimensions", () => {
    const definition = manifest();
    expect(definition).toMatchObject({ start_url: "/", scope: "/", display: "standalone" });
    expect(definition.icons?.map((icon) => icon.sizes)).toEqual(["192x192", "512x512"]);
    for (const icon of definition.icons ?? []) {
      expect(icon.src).toMatch(/^\/athleat-icon-(192|512)\.png\?v=2$/);
      const png = readFileSync(new URL(`../../public${icon.src.split("?")[0]}`, import.meta.url));
      const dimensions = `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
      expect(dimensions).toBe(icon.sizes);
    }
  });

  it("uses the same cache-busted ATHLEAT icon for browser tabs and Apple home screens", () => {
    expect(layoutSource).toContain('icon: "/athleat-icon-192.png?v=2"');
    expect(layoutSource).toContain('apple: "/athleat-icon-192.png?v=2"');
    expect(layoutSource).not.toMatch(/(?:icon|apple):\s*["']\/favicon\.ico/);
  });
});
