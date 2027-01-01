import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const calendarPage = readFileSync(
  join(process.cwd(), "src", "app", "(app)", "calendar", "page.tsx"),
  "utf8",
).replace(/\r\n/g, "\n");

describe("calendar load feedback", () => {
  it("announces profile load failure assertively and keeps partial results polite", () => {
    expect(calendarPage).toContain(
      'role="alert">The calendar is temporarily unavailable.</p>',
    );
    expect(calendarPage).toContain(
      '<p role="status" className="text-sm text-muted-foreground">Some activity could not be loaded for this period.</p>',
    );
  });

  it("shows disabled controls when period navigation reaches its supported limits", () => {
    expect(calendarPage).toContain("{range.previous");
    expect(calendarPage).toContain("{range.next");
    expect(calendarPage).toContain('type="button" disabled className="inline-flex min-h-11 items-center px-2 text-sm text-muted-foreground disabled:cursor-not-allowed">Previous {view}</button>');
    expect(calendarPage).toContain('type="button" disabled className="inline-flex min-h-11 items-center px-2 text-sm text-muted-foreground disabled:cursor-not-allowed">Next {view}</button>');
  });
});
