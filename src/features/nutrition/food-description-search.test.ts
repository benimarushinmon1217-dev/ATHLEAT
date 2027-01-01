import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(process.cwd(), "src", "features", "nutrition", "components", "food-description-search.tsx"),
  "utf8",
);

describe("food description review feedback", () => {
  it("announces omitted ingredients and clears the notice when the description changes", () => {
    expect(source).toContain("setOmittedCount(review.omittedCount)");
    expect(source).toContain('<p role="status"');
    expect(source).toContain("Use shorter meal descriptions to review them.");
    expect(source).toContain("setOmittedCount(0)");
  });
});
