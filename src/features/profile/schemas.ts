import { z } from "zod";

import { calculateMacroCalories } from "@/domain/goals/nutrition-targets";
import {
  heightToCentimeters,
  roundTo,
  weightToKilograms,
} from "@/lib/units/conversions";

const activityLevels = [
  "sedentary",
  "lightly_active",
  "moderately_active",
  "very_active",
  "extremely_active",
] as const;

const goalTypes = ["lose", "maintain", "gain"] as const;

const numericField = z
  .string()
  .trim()
  .regex(/^\d+(?:\.\d+)?$/, "Enter a valid number.")
  .transform(Number);

const profileBaseSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  ageYears: numericField.pipe(z.number().int().min(18).max(100)),
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, "Choose a valid timezone."),
  preferredUnits: z.enum(["metric", "imperial"]),
  height: numericField.pipe(z.number().positive()),
  currentWeight: numericField.pipe(z.number().positive()),
  goalType: z.enum(goalTypes),
  targetWeight: numericField.pipe(z.number().positive()),
  pacePercentPerWeek: numericField.pipe(z.number().min(0.1).max(0.7)),
  activityLevel: z.enum(activityLevels),
  calories: numericField.pipe(z.number().int().min(1000).max(10000)),
  proteinG: numericField.pipe(z.number().int().min(0).max(500)),
  carbohydratesG: numericField.pipe(z.number().int().min(0).max(1000)),
  fatG: numericField.pipe(z.number().int().min(0).max(500)),
  targetSource: z.enum(["estimated", "manual"]),
});

export const profileOnboardingSchema = profileBaseSchema
  .superRefine((values, context) => {
    const heightCm = roundTo(
      heightToCentimeters(values.height, values.preferredUnits),
      2,
    );
    const currentWeightKg = roundTo(
      weightToKilograms(values.currentWeight, values.preferredUnits),
      3,
    );
    const targetWeightKg = roundTo(
      weightToKilograms(values.targetWeight, values.preferredUnits),
      3,
    );

    if (heightCm < 120 || heightCm > 230) {
      context.addIssue({
        code: "custom",
        path: ["height"],
        message: "Enter a height between 120 cm and 230 cm.",
      });
    }

    if (currentWeightKg < 30 || currentWeightKg > 350) {
      context.addIssue({
        code: "custom",
        path: ["currentWeight"],
        message: "Enter a weight between 30 kg and 350 kg.",
      });
    }

    if (targetWeightKg < 30 || targetWeightKg > 350) {
      context.addIssue({
        code: "custom",
        path: ["targetWeight"],
        message: "Enter a target between 30 kg and 350 kg.",
      });
    }

    if (
      values.goalType === "lose" &&
      roundTo(targetWeightKg, 3) >= roundTo(currentWeightKg, 3)
    ) {
      context.addIssue({
        code: "custom",
        path: ["targetWeight"],
        message: "A weight-loss target must be below your current weight.",
      });
    }
    if (
      values.goalType === "gain" &&
      roundTo(targetWeightKg, 3) <= roundTo(currentWeightKg, 3)
    ) {
      context.addIssue({
        code: "custom",
        path: ["targetWeight"],
        message: "A weight-gain target must be above your current weight.",
      });
    }
    if (
      values.goalType === "maintain" &&
      roundTo(targetWeightKg, 3) !== roundTo(currentWeightKg, 3)
    ) {
      context.addIssue({
        code: "custom",
        path: ["targetWeight"],
        message: "For maintaining, target weight should match current weight.",
      });
    }

    const macroCalories = calculateMacroCalories(values);
    if (Math.abs(macroCalories - values.calories) > Math.max(50, values.calories * 0.1)) {
      context.addIssue({
        code: "custom",
        path: ["carbohydratesG"],
        message:
          "Adjust your macros so their calories stay reasonably close to your daily target.",
      });
    }
  })
  .transform((values) => {
    const heightCm = roundTo(
      heightToCentimeters(values.height, values.preferredUnits),
      2,
    );
    const currentWeightKg = roundTo(
      weightToKilograms(values.currentWeight, values.preferredUnits),
      3,
    );
    const targetWeightKg = roundTo(
      weightToKilograms(values.targetWeight, values.preferredUnits),
      3,
    );
    const goalPaceKgPerWeek =
      values.goalType === "maintain"
        ? 0
        : (currentWeightKg * values.pacePercentPerWeek) / 100;

    return {
      ...values,
      ageYears: Math.round(values.ageYears),
      heightCm,
      currentWeightKg,
      targetWeightKg,
      goalPaceKgPerWeek,
    };
  });

export type ProfileOnboardingInput = z.input<typeof profileOnboardingSchema>;
export type ParsedProfileOnboarding = z.output<typeof profileOnboardingSchema>;

export { activityLevels, goalTypes };
