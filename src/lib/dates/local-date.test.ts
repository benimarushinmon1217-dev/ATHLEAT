import { describe, expect, it } from "vitest";

import {
  addCalendarDays,
  addCalendarMonths,
  getMiddleOfLocalDateUtc,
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

  it("returns the first instant of a date when its local midnight is skipped", () => {
    const start = getStartOfLocalDateUtc("2018-11-04", "America/Sao_Paulo");

    expect(start.toISOString()).toBe("2018-11-04T03:00:00.000Z");
    expect(getLocalDateForTimeZone(start, "America/Sao_Paulo")).toBe("2018-11-04");
  });

  it("rejects a local calendar date skipped by a timezone change", () => {
    expect(() => getStartOfLocalDateUtc("2011-12-30", "Pacific/Apia")).toThrow(RangeError);
  });

  it("chooses a timestamp inside the selected local day across extreme offsets and skipped dates", () => {
    const cases = [
      ["2026-11-06", "Pacific/Kiritimati"],
      ["2026-03-08", "America/Los_Angeles"],
      ["2011-12-29", "Pacific/Apia"],
    ] as const;

    for (const [localDate, timeZone] of cases) {
      const middle = getMiddleOfLocalDateUtc(localDate, timeZone);
      expect(getLocalDateForTimeZone(middle, timeZone)).toBe(localDate);
    }
  });
});
