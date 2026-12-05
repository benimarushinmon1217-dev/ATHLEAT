import { describe, expect, it } from "vitest";

import {
  centimetersToInches,
  centimetersToHeight,
  heightToCentimeters,
  inchesToCentimeters,
  kilogramsToWeight,
  weightToKilograms,
} from "@/lib/units/conversions";

describe("measurement unit conversions", () => {
  it("converts pounds and kilograms in both directions", () => {
    expect(weightToKilograms(220.46226218, "imperial")).toBeCloseTo(100, 8);
    expect(kilogramsToWeight(100, "imperial")).toBeCloseTo(220.46226218, 8);
    expect(weightToKilograms(72.5, "metric")).toBe(72.5);
  });

  it("converts inches and centimeters in both directions", () => {
    expect(heightToCentimeters(70, "imperial")).toBe(177.8);
    expect(centimetersToHeight(177.8, "imperial")).toBe(70);
    expect(heightToCentimeters(177.8, "metric")).toBe(177.8);
    expect(centimetersToInches(100)).toBeCloseTo(39.37007874, 7);
    expect(inchesToCentimeters(39.37007874)).toBeCloseTo(100, 7);
  });
});
