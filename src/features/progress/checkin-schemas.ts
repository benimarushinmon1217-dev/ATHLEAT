import { z } from "zod";

import { isValidLocalDate } from "@/lib/dates/local-date";
import { inchesToCentimeters } from "@/lib/units/conversions";

const optionalMeasurement = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : Number(value)))
  .refine((value) => value === null || Number.isFinite(value), {
    message: "Enter a valid number.",
  });

export function createCheckinSchema(
  preferredUnits: "metric" | "imperial",
) {
  const minWeight = preferredUnits === "metric" ? 30 : 66.138678654;
  const maxWeight = preferredUnits === "metric" ? 350 : 771.61791763;
  const minWaist = preferredUnits === "metric" ? 30 : 30 / 2.54;
  const maxWaist = preferredUnits === "metric" ? 250 : 250 / 2.54;

  return z.object({
    date: z.string().refine(isValidLocalDate, "Enter a valid check-in date."),
    weight: z
      .string()
      .trim()
      .min(1, "Body weight is required.")
      .transform(Number)
      .refine(Number.isFinite, "Enter a valid body weight.")
      .refine(
        (value) => value >= minWeight && value <= maxWeight,
        `Enter a body weight between ${minWeight === 30 ? "30 and 350 kg" : "66.1 and 771.6 lbs"}.`,
      ),
    waist: optionalMeasurement.refine((value) => {
      if (value === null) return true;
      const centimeters =
        preferredUnits === "metric" ? value : inchesToCentimeters(value);
      return (
        value >= minWaist &&
        value <= maxWaist &&
        centimeters >= 30 &&
        centimeters <= 250
      );
    }, preferredUnits === "metric"
      ? "Waist must be between 30 and 250 cm."
      : "Waist must be between 11.81 and 98.43 inches."),
    bodyFat: optionalMeasurement.refine(
      (value) => value === null || (value >= 2 && value <= 75),
      "Body fat must be between 2 and 75%.",
    ),
    notes: z.string().trim().max(500, "Notes must be 500 characters or fewer."),
  });
}

export const checkinIdSchema = z.object({
  checkInId: z.string().uuid("Select a valid check-in."),
});
