import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync("src/features/account/downloads.tsx", "utf8");

describe("account export scope copy", () => {
  it("explains JSON exclusions and the limited CSV scope", () => {
    expect(source).toContain("login email; it excludes your password, internal service records, and backups");
    expect(source).toContain("Workout CSVs include session summaries, not exercise or set details");
    expect(source).toContain("Date filters apply only to CSVs.");
  });

  it("announces download failures as alerts", () => {
    expect(source).toContain('{message && <p role="alert"');
  });
});
