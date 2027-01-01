import { z } from "zod";

import { isValidLocalDate } from "@/lib/dates/local-date";

const numericText = z
  .string()
  .trim()
  .regex(/^(?:\d+|\d*\.\d+)$/, "Enter a valid non-negative number.")
  .transform(Number);

const mealTypes = ["breakfast", "lunch", "dinner", "snack"] as const;

const nutritionValue = numericText.pipe(z.number().min(0).max(100000));

export const customFoodSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    brand: z.string().trim().max(120).optional().default(""),
    servingDescription: z.string().trim().min(1).max(160),
    servingSize: numericText.pipe(z.number().min(0.001).max(10000)),
    servingUnit: z.enum(["g", "ml", "piece"]),
    calories: nutritionValue.optional().or(z.literal("")),
    proteinG: nutritionValue.optional().or(z.literal("")),
    carbohydratesG: nutritionValue.optional().or(z.literal("")),
    fatG: nutritionValue.optional().or(z.literal("")),
  })
  .superRefine((food, context) => {
    const nutrients = [food.calories, food.proteinG, food.carbohydratesG, food.fatG];
    if (!nutrients.some((value) => typeof value === "number")) {
      context.addIssue({
        code: "custom",
        path: ["calories"],
        message: "Enter at least one nutrition value.",
      });
    }
  })
  .transform((food) => ({
    ...food,
    calories: food.calories === "" ? null : food.calories ?? null,
    proteinG: food.proteinG === "" ? null : food.proteinG ?? null,
    carbohydratesG:
      food.carbohydratesG === "" ? null : food.carbohydratesG ?? null,
    fatG: food.fatG === "" ? null : food.fatG ?? null,
    brand: food.brand || null,
  }));

export const logFoodSchema = z.object({
  provider: z.enum(["usda", "open_food_facts", "local", "custom"]),
  providerId: z.string().trim().min(1).max(64),
  quantity: numericText.pipe(z.number().min(0.001).max(10000)),
  quantityUnit: z.enum(["g", "ml", "serving"]),
  mealType: z.enum(mealTypes),
  localDate: z.string()
    .refine(isValidLocalDate, "Select a valid local calendar date.")
    .optional(),
});

export const updateFoodLogSchema = z.object({
  id: z.string().uuid(),
  updatedAt: z.iso.datetime({ offset: true }),
  quantity: numericText.pipe(z.number().min(0.001).max(10000)),
  mealType: z.enum(mealTypes),
});

export const deleteFoodLogSchema = z.object({
  id: z.string().uuid(),
  updatedAt: z.iso.datetime({ offset: true }),
});

export type CustomFoodInput = z.input<typeof customFoodSchema>;
export type ParsedCustomFood = z.output<typeof customFoodSchema>;
export type LogFoodInput = z.input<typeof logFoodSchema>;
export type UpdateFoodLogInput = z.input<typeof updateFoodLogSchema>;
