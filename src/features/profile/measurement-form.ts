import {
  centimetersToHeight,
  heightToCentimeters,
  kilogramsToWeight,
  roundTo,
  weightToKilograms,
  type MeasurementSystem,
} from "@/lib/units/conversions";

export type ProfileMeasurement = "height" | "weight";

function inputPrecision(
  measurement: ProfileMeasurement,
  system: MeasurementSystem,
) {
  if (system === "imperial") return 3;
  return measurement === "height" ? 2 : 3;
}

function canonicalToInput(
  canonicalValue: number,
  measurement: ProfileMeasurement,
  system: MeasurementSystem,
) {
  const displayValue =
    measurement === "height"
      ? centimetersToHeight(canonicalValue, system)
      : kilogramsToWeight(canonicalValue, system);
  const precision = inputPrecision(measurement, system);
  return roundTo(displayValue, precision).toFixed(precision);
}

export function formatProfileMeasurementInput(
  canonicalValue: number,
  measurement: ProfileMeasurement,
  system: MeasurementSystem,
) {
  return canonicalToInput(canonicalValue, measurement, system);
}

export function convertProfileMeasurementInput(
  value: string,
  measurement: ProfileMeasurement,
  fromSystem: MeasurementSystem,
  toSystem: MeasurementSystem,
) {
  if (fromSystem === toSystem) return value;

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return value;

  const canonicalValue =
    measurement === "height"
      ? heightToCentimeters(parsed, fromSystem)
      : weightToKilograms(parsed, fromSystem);
  return canonicalToInput(canonicalValue, measurement, toSystem);
}
