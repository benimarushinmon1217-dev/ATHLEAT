import { describe, expect, it } from "vitest";

import {
  addCalendarDays,
  addCalendarMonths,
  getStartOfLocalDateUtc,
  getLocalDateForTimeZone,
  isValidLocalDate,
} from "@/lib/dates/local-date";

describe("local date handling", () => {
  it("derives the date from the configured timezone around UTC midnight", () => {
    const instant = new Date("2026-11-05T16:30:00.000Z");
    expect(getLocalDateForTimeZone(instant, "Asia/Manila")).toBe("2026-11-06");
    expect(getLocalDateForTimeZone(instant, "America/Los_Angeles")).toBe(
      "2026-11-05",
    );
  });

  it("rejects malformed or impossible local calendar dates", () => {
    expect(isValidLocalDate("2026-11-06")).toBe(true);
    expect(isValidLocalDate("2026-02-30")).toBe(false);
    expect(isValidLocalDate("06-11-2026")).toBe(false);
  });

  it("navigates calendar dates without using server-local timezone rules", () => {
    expect(addCalendarDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addCalendarDays("2026-03-08", 1)).toBe("2026-03-09");
    expect(addCalendarMonths("2026-03-08", -12)).toBe("2025-03-08");
    expect(addCalendarMonths("2024-02-29", -12)).toBe("2023-02-28");
  });

  it("computes local day boundaries across timezone offsets and DST", () => {
    const manilaStart = getStartOfLocalDateUtc(
      "2026-11-06",
      "Asia/Manila",
    );
    expect(manilaStart.toISOString()).toBe("2026-11-05T16:00:00.000Z");
    expect(
      getLocalDateForTimeZone(manilaStart, "Asia/Manila"),
    ).toBe("2026-11-06");

    const beforeDst = getStartOfLocalDateUtc(
      "2026-03-08",
      "America/Los_Angeles",
    );
    const afterDst = getStartOfLocalDateUtc(
      "2026-03-09",
      "America/Los_Angeles",
    );
    expect(afterDst.getTime() - beforeDst.getTime()).toBe(23 * 60 * 60 * 1000);
  });
});
