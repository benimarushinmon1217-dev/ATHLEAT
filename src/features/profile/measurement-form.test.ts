import { describe, expect, it } from "vitest";

import {
  convertProfileMeasurementInput,
  formatProfileMeasurementInput,
} from "@/features/profile/measurement-form";

describe("profile measurement inputs", () => {
  it("keeps canonical height and weight through metric and imperial display round trips", () => {
    const heightInches = convertProfileMeasurementInput(
      "120.00",
      "height",
      "metric",
      "imperial",
    );
    const currentWeightPounds = convertProfileMeasurementInput(
      "80.002",
      "weight",
      "metric",
      "imperial",
    );
    const targetWeightPounds = convertProfileMeasurementInput(
      "70.001",
      "weight",
      "metric",
      "imperial",
    );

    expect(heightInches).toBe("47.244");
    expect(currentWeightPounds).toBe("176.374");
    expect(targetWeightPounds).toBe("154.326");
    expect(
      convertProfileMeasurementInput(
        heightInches,
        "height",
        "imperial",
        "metric",
      ),
    ).toBe("120.00");
    expect(
      convertProfileMeasurementInput(
        currentWeightPounds,
        "weight",
        "imperial",
        "metric",
      ),
    ).toBe("80.002");
    expect(
      convertProfileMeasurementInput(
        targetWeightPounds,
        "weight",
        "imperial",
        "metric",
      ),
    ).toBe("70.001");
  });

  it("round trips every supported canonical height and weight precision step", () => {
    const failures: string[] = [];

    for (let hundredthsOfCentimeter = 12000; hundredthsOfCentimeter <= 23000; hundredthsOfCentimeter += 1) {
      const metric = (hundredthsOfCentimeter / 100).toFixed(2);
      const imperial = convertProfileMeasurementInput(
        metric,
        "height",
        "metric",
        "imperial",
      );
      const restored = convertProfileMeasurementInput(
        imperial,
        "height",
        "imperial",
        "metric",
      );
      if (restored !== metric) failures.push(`height ${metric} cm → ${imperial} in → ${restored} cm`);
    }

    for (let thousandthsOfKilogram = 30000; thousandthsOfKilogram <= 350000; thousandthsOfKilogram += 1) {
      const metric = (thousandthsOfKilogram / 1000).toFixed(3);
      const imperial = convertProfileMeasurementInput(
        metric,
        "weight",
        "metric",
        "imperial",
      );
      const restored = convertProfileMeasurementInput(
        imperial,
        "weight",
        "imperial",
        "metric",
      );
      if (restored !== metric) failures.push(`weight ${metric} kg → ${imperial} lb → ${restored} kg`);
    }

    expect(failures).toEqual([]);
  });

  it("hydrates the minimum supported height into a parseable imperial value", () => {
    expect(formatProfileMeasurementInput(120, "height", "imperial")).toBe(
      "47.244",
    );
  });

  it("leaves empty and invalid drafts unchanged when the display system changes", () => {
    expect(
      convertProfileMeasurementInput("", "height", "metric", "imperial"),
    ).toBe("");
    expect(
      convertProfileMeasurementInput("invalid", "weight", "metric", "imperial"),
    ).toBe("invalid");
  });
});
