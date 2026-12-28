import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  OpenAiServiceError,
  requestOpenAiStructured,
} from "@/services/ai/openai";

const nutrientSchema = z.number().finite().min(0).max(10000);
const estimatePayloadSchema = z.object({
  version: z.literal(1),
  name: z.string().trim().min(1).max(160),
  quantity: z.number().finite().min(0.001).max(10000),
  unit: z.enum(["g", "ml", "serving"]),
  calories: nutrientSchema,
  proteinG: nutrientSchema,
  carbohydratesG: nutrientSchema,
  fatG: nutrientSchema,
  confidence: z.enum(["low", "medium", "high"]),
  notes: z.string().trim().max(500),
});

export type FoodEstimatePayload = z.infer<typeof estimatePayloadSchema>;

const aiResponseSchema = z.object({
  foods: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(160),
        quantity: z.number().finite().min(0.001).max(10000),
        unit: z.enum(["g", "ml", "serving"]),
        calories: nutrientSchema,
        protein_g: nutrientSchema,
        carbohydrates_g: nutrientSchema,
        fat_g: nutrientSchema,
        confidence: z.enum(["low", "medium", "high"]),
        quantity_assumed: z.boolean(),
        preparation: z.string().trim().max(160),
        uncertainty: z.string().trim().max(400),
      }),
    )
    .min(1)
    .max(12),
});

export class FoodEstimationError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "FoodEstimationError";
  }
}

function getSigningKey() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    throw new FoodEstimationError(
      "AI meal interpretation is not configured. Set the server-only OPENAI_API_KEY to enable it; food search and manual logging remain available.",
      503,
    );
  }
  return key;
}

function signature(payload: string) {
  return createHmac("sha256", getSigningKey())
    .update(`athleat-food-estimate-v1:${payload}`)
    .digest();
}

export function signFoodEstimate(
  input: Omit<FoodEstimatePayload, "version">,
) {
  const payload = estimatePayloadSchema.parse({ version: 1, ...input });
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${signature(encoded).toString("base64url")}`;
}

export function verifyFoodEstimateToken(token: string): FoodEstimatePayload {
  const [encoded, suppliedSignature, extra] = token.split(".");
  if (!encoded || !suppliedSignature || extra) {
    throw new FoodEstimationError("A meal estimate could not be verified.", 400);
  }
  const expected = signature(encoded);
  let actual: Buffer;
  try {
    actual = Buffer.from(suppliedSignature, "base64url");
  } catch {
    throw new FoodEstimationError("A meal estimate could not be verified.", 400);
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    throw new FoodEstimationError("A meal estimate could not be verified.", 400);
  }

  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    throw new FoodEstimationError("A meal estimate could not be verified.", 400);
  }
  const parsed = estimatePayloadSchema.safeParse(decoded);
  if (!parsed.success) {
    throw new FoodEstimationError("A meal estimate could not be verified.", 400);
  }
  return parsed.data;
}

export async function interpretFoodDescription(
  description: string,
  signal?: AbortSignal,
) {
  getSigningKey();
  let decoded: unknown;
  try {
    decoded = await requestOpenAiStructured({
      name: "food_estimates",
      temperature: 0.1,
      schema: {
        type: "object",
        additionalProperties: false,
        required: ["foods"],
        properties: {
          foods: {
            type: "array",
            minItems: 1,
            maxItems: 12,
            items: {
              type: "object",
              additionalProperties: false,
              required: [
                "name",
                "quantity",
                "unit",
                "calories",
                "protein_g",
                "carbohydrates_g",
                "fat_g",
                "confidence",
                "quantity_assumed",
                "preparation",
                "uncertainty",
              ],
              properties: {
                name: { type: "string" },
                quantity: { type: "number" },
                unit: { type: "string", enum: ["g", "ml", "serving"] },
                calories: { type: "number" },
                protein_g: { type: "number" },
                carbohydrates_g: { type: "number" },
                fat_g: { type: "number" },
                confidence: {
                  type: "string",
                  enum: ["low", "medium", "high"],
                },
                quantity_assumed: { type: "boolean" },
                preparation: { type: "string" },
                uncertainty: { type: "string" },
              },
            },
          },
        },
      },
      messages: [
        {
          role: "system",
          content:
            "Estimate food nutrition for logging, never as verified facts or medical advice. Identify every separate food in the meal, including Philippine dishes and common local descriptions. Prefer an explicit user quantity. When absent or ambiguous, use a clearly stated typical portion, set quantity_assumed=true, and lower confidence. Return total calories, protein, carbohydrates, and fat for exactly the reported quantity, with preparation included in the food name or preparation field. Choose g for weighed solids, ml for measured liquids, or serving when a count/portion is more appropriate. Do not invent brand-specific facts. Explain important uncertainty briefly.",
        },
        { role: "user", content: description },
      ],
      signal,
    });
  } catch (error) {
    if (error instanceof OpenAiServiceError) {
      throw new FoodEstimationError(error.message, error.status);
    }
    throw error;
  }
  const parsed = aiResponseSchema.safeParse(decoded);
  if (!parsed.success) {
    throw new FoodEstimationError(
      "The food estimation provider returned unsupported nutrition values.",
      502,
    );
  }

  return parsed.data.foods.map((food) => {
    const confidence = food.quantity_assumed ? "low" : food.confidence;
    return {
      ...food,
      confidence,
      token: signFoodEstimate({
        name: food.name,
        quantity: food.quantity,
        unit: food.unit,
        calories: food.calories,
        proteinG: food.protein_g,
        carbohydratesG: food.carbohydrates_g,
        fatG: food.fat_g,
        confidence,
        notes: [
          food.quantity_assumed ? "Portion quantity was assumed." : "",
          food.preparation,
          food.uncertainty,
        ]
          .filter(Boolean)
          .join(" ")
          .slice(0, 500),
      }),
    };
  });
}
