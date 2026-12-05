import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "./manifest";

describe("ATHLEAT application manifest", () => {
  it("serves a standalone app with the declared raster icon dimensions", () => {
    const definition = manifest();
    expect(definition).toMatchObject({ start_url: "/", scope: "/", display: "standalone" });
    expect(definition.icons?.map((icon) => icon.sizes)).toEqual(["192x192", "512x512"]);
    for (const icon of definition.icons ?? []) {
      const png = readFileSync(new URL(`../../public${icon.src}`, import.meta.url));
      const dimensions = `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
      expect(dimensions).toBe(icon.sizes);
    }
  });
});
