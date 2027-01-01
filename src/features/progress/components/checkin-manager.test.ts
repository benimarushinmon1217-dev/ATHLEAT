import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(process.cwd(), "src/features/progress/components/checkin-manager.tsx"),
  "utf8",
).replace(/\r\n/g, "\n");

describe("progress check-in form", () => {
  it("locks measurements and notes while a save is pending", () => {
    const fields = source
      .slice(source.indexOf('<fieldset\n            aria-label="Check-in measurements"'), source.indexOf("</fieldset>"))
      .replace(/\r\n/g, "\n");

    expect(fields).toContain("disabled={isPending}");
    expect(fields).toContain('type="date"');
    expect(fields).toContain('type="number"');
    expect(fields).toContain("<textarea");
  });
});
