import { describe, expect, it } from "vitest";

import { toProviderWarnings } from "./provider-warnings";

describe("food provider warnings", () => {
  it("keeps matching warning messages distinct by provider", () => {
    expect(
      toProviderWarnings({
        usda: "Provider timed out.",
        open_food_facts: "Provider timed out.",
      }),
    ).toEqual([
      { provider: "usda", message: "Provider timed out." },
      { provider: "open_food_facts", message: "Provider timed out." },
    ]);
  });

  it("omits missing or empty warning messages", () => {
    expect(toProviderWarnings({ usda: "", open_food_facts: undefined })).toEqual(
      [],
    );
  });
});
