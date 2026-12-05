const POUNDS_PER_KILOGRAM = 2.2046226218;
const CENTIMETERS_PER_INCH = 2.54;

export type MeasurementSystem = "metric" | "imperial";

export function weightToKilograms(
  value: number,
  system: MeasurementSystem,
): number {
  return system === "metric" ? value : value / POUNDS_PER_KILOGRAM;
}

export function kilogramsToWeight(
  valueKg: number,
  system: MeasurementSystem,
): number {
  return system === "metric" ? valueKg : valueKg * POUNDS_PER_KILOGRAM;
}

export function heightToCentimeters(
  value: number,
  system: MeasurementSystem,
): number {
  return system === "metric" ? value : value * CENTIMETERS_PER_INCH;
}

export function centimetersToHeight(
  valueCm: number,
  system: MeasurementSystem,
): number {
  return system === "metric" ? valueCm : valueCm / CENTIMETERS_PER_INCH;
}

export function centimetersToInches(valueCm: number): number {
  return valueCm / CENTIMETERS_PER_INCH;
}

export function inchesToCentimeters(valueInches: number): number {
  return valueInches * CENTIMETERS_PER_INCH;
}

export function roundTo(value: number, decimalPlaces: number): number {
  const factor = 10 ** decimalPlaces;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
