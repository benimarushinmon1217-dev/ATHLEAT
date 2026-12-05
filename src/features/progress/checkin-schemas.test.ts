import { describe, expect, it } from "vitest";

import { createCheckinSchema } from "@/features/progress/checkin-schemas";

const valid = {
  date: "2026-03-08",
  weight: "100",
  waist: "",
  bodyFat: "",
  notes: "",
};

describe("body progress check-in validation", () => {
  it("accepts a required weight with missing optional measurements", () => {
    expect(createCheckinSchema("metric").safeParse(valid).success).toBe(true);
  });

  it("validates kg and lbs entry ranges independently", () => {
    expect(
      createCheckinSchema("metric").safeParse({ ...valid, weight: "45" })
        .success,
    ).toBe(true);
    expect(
      createCheckinSchema("imperial").safeParse({ ...valid, weight: "45" })
        .success,
    ).toBe(false);
    expect(
      createCheckinSchema("imperial").safeParse({ ...valid, weight: "220" })
        .success,
    ).toBe(true);
  });

  it("validates waist in the selected unit while preserving canonical cm bounds", () => {
    expect(
      createCheckinSchema("metric").safeParse({
        ...valid,
        waist: "100",
      }).success,
    ).toBe(true);
    expect(
      createCheckinSchema("imperial").safeParse({
        ...valid,
        waist: "39.37",
      }).success,
    ).toBe(true);
    expect(
      createCheckinSchema("imperial").safeParse({
        ...valid,
        waist: "10",
      }).success,
    ).toBe(false);
  });

  it("rejects malformed dates and invalid waist/body-fat values", () => {
    expect(
      createCheckinSchema("metric").safeParse({
        ...valid,
        date: "2026-02-30",
      }).success,
    ).toBe(false);
    expect(
      createCheckinSchema("metric").safeParse({
        ...valid,
        waist: "0",
      }).success,
    ).toBe(false);
    expect(
      createCheckinSchema("metric").safeParse({
        ...valid,
        bodyFat: "100",
      }).success,
    ).toBe(false);
  });

  it("rejects empty weight and non-numeric optional values", () => {
    expect(
      createCheckinSchema("metric").safeParse({ ...valid, weight: "" })
        .success,
    ).toBe(false);
    expect(
      createCheckinSchema("metric").safeParse({
        ...valid,
        waist: "not a number",
      }).success,
    ).toBe(false);
  });
});
