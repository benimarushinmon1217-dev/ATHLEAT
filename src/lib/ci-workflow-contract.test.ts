import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(
  new URL("../../.github/workflows/ci.yml", import.meta.url),
  "utf8",
);

describe("CI workflow action references", () => {
  it("pins every external action to a full commit SHA", () => {
    const references = [
      ...workflow.matchAll(/^\s*- uses:\s*([^\s#]+)(?:\s+#.*)?$/gm),
    ].map(([, reference]) => reference);

    expect(references).toEqual([
      "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1",
      "actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce",
    ]);
    expect(references.every((reference) => /@[0-9a-f]{40}$/.test(reference))).toBe(
      true,
    );
  });
});
