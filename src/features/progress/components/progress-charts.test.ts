import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ProgressLineChart } from "./progress-charts";

describe("progress chart semantics", () => {
  it("keeps dated values keyboard-readable without announcing them as actions", () => {
    const html = renderToStaticMarkup(
      createElement(ProgressLineChart, {
        title: "Calories",
        description: "Daily calories consumed.",
        points: [
          { date: "2026-12-27", value: 1800 },
          { date: "2026-12-28", value: 1900 },
        ],
        valueLabel: "kcal",
        emptyMessage: "No calorie data yet.",
      }),
    );

    expect(html).toContain('role="group"');
    expect(html).toContain('role="img"');
    expect(html).toContain("1800 kcal");
    expect(html).not.toContain('role="button"');
  });
});
