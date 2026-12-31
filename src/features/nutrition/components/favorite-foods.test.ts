import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { FavoriteFoods } from "./favorite-foods";

describe("favorite food availability feedback", () => {
  it("announces unavailable favorites as an alert", () => {
    const html = renderToStaticMarkup(createElement(FavoriteFoods, {
      foods: [],
      available: false,
      disabled: false,
      onSelect: () => {},
      onRemove: () => {},
    }));

    expect(html).toContain('role="alert"');
    expect(html).toContain("Favorites are unavailable right now.");
  });
});
