import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AccountDownloadFeedback, AccountExportDateRange } from "./downloads";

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

  it("locks date filters during an export and enables them when it finishes", () => {
    const pendingHtml = renderToStaticMarkup(
      createElement(AccountExportDateRange, { kind: "nutrition", pending: true }),
    );
    const readyHtml = renderToStaticMarkup(
      createElement(AccountExportDateRange, { kind: "nutrition", pending: false }),
    );

    expect(pendingHtml).toMatch(/<fieldset disabled=""/);
    expect(pendingHtml).toContain('name="from"');
    expect(pendingHtml).toContain('name="to"');
    expect(readyHtml).toContain("<fieldset");
    expect(readyHtml).not.toContain("disabled=");
    expect(source).toContain("<AccountExportDateRange kind={kind} pending={pending} />");
  });
});
