import { z } from "zod";
import { isValidLocalDate } from "@/lib/dates/local-date";

const quantity = z.number().finite().min(0.001).max(10000);
const nutrient = z.number().finite().min(0).max(10000);

export const estimatedMealSchema = z.object({
  localDate: z.string().refine(isValidLocalDate, "Select a valid local calendar date."),
  mealType: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  items: z
    .array(
      z.discriminatedUnion("kind", [
        z.object({
          kind: z.literal("ai"),
          token: z.string().min(16).max(5000),
          name: z.string().trim().min(1).max(160),
          quantity,
          quantityUnit: z.enum(["g", "ml", "serving"]),
        }),
        z.object({
          kind: z.literal("manual"),
          name: z.string().trim().min(1).max(160),
          quantity,
          quantityUnit: z.enum(["g", "ml", "serving"]),
          calories: nutrient,
          proteinG: nutrient,
          carbohydratesG: nutrient,
          fatG: nutrient,
        }),
      ]),
    )
    .min(1)
    .max(12),
});

export type EstimatedMealInput = z.input<typeof estimatedMealSchema>;
