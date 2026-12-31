import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AccountDownloadFeedback } from "./downloads";

const source = readFileSync("src/features/account/downloads.tsx", "utf8");

describe("account export scope copy", () => {
  it("explains JSON exclusions and the limited CSV scope", () => {
    expect(source).toContain("login email; it excludes your password, internal service records, and backups");
    expect(source).toContain("The Nutrition CSV is a summary of logged amounts and macros; it omits brand, detailed serving/nutrient-basis, source ID/attribution, and estimation metadata available in Account JSON.");
    expect(source).toContain("Workout CSVs include session summaries, not exercise or set details");
    expect(source).toContain("Date filters apply only to CSVs.");
  });

  it("renders download failures as alerts", () => {
    const html = renderToStaticMarkup(
      createElement(AccountDownloadFeedback, {
        message: "The download was interrupted. Check your connection and try again.",
      }),
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("The download was interrupted.");
  });
});
