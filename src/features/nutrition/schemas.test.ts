import { describe, expect, it } from "vitest";

import {
  customFoodSchema,
  deleteFoodLogSchema,
  logFoodSchema,
  updateFoodLogSchema,
} from "@/features/nutrition/schemas";

const customFood = {
  name: "Homemade oats",
  brand: "",
  servingDescription: "1 bowl",
  servingSize: "250",
  servingUnit: "g",
  calories: "320",
  proteinG: "12",
  carbohydratesG: "54",
  fatG: "7",
};

describe("nutrition input schemas", () => {
  it("normalizes valid custom foods and optional nutrition values", () => {
    expect(
      customFoodSchema.parse({
        ...customFood,
        proteinG: "",
      }),
    ).toMatchObject({
      name: "Homemade oats",
      brand: null,
      servingSize: 250,
      calories: 320,
      proteinG: null,
    });
  });

  it("requires at least one known nutrition value", () => {
    expect(
      customFoodSchema.safeParse({
        ...customFood,
        calories: "",
        proteinG: "",
        carbohydratesG: "",
        fatG: "",
      }).success,
    ).toBe(false);
    expect(customFoodSchema.safeParse({
      ...customFood,
      calories: undefined,
      proteinG: "",
      carbohydratesG: undefined,
      fatG: undefined,
    }).success).toBe(false);
    expect(customFoodSchema.safeParse({
      ...customFood,
      calories: "0",
      proteinG: undefined,
      carbohydratesG: undefined,
      fatG: undefined,
    }).success).toBe(true);
  });

  it("rejects negative values and invalid serving quantities", () => {
    expect(
      customFoodSchema.safeParse({ ...customFood, calories: "-20" }).success,
    ).toBe(false);
    expect(
      customFoodSchema.safeParse({ ...customFood, servingSize: "0" }).success,
    ).toBe(false);
  });

  it("validates meal type and positive log quantity", () => {
    expect(
      logFoodSchema.safeParse({
        provider: "usda",
        providerId: "123",
        quantity: "150.5",
        quantityUnit: "g",
        mealType: "lunch",
      }).success,
    ).toBe(true);
    expect(
      logFoodSchema.safeParse({
        provider: "usda",
        providerId: "123",
        quantity: "0",
        quantityUnit: "g",
        mealType: "lunch",
      }).success,
    ).toBe(false);
    expect(
      logFoodSchema.safeParse({
        provider: "usda",
        providerId: "123",
        quantity: "100",
        quantityUnit: "g",
        mealType: "brunch",
      }).success,
    ).toBe(false);
    expect(logFoodSchema.safeParse({
      provider: "local",
      providerId: "philfct-a020",
      quantity: "100",
      quantityUnit: "g",
      mealType: "lunch",
    }).success).toBe(true);
  });

  it("only accepts UUIDs for edit and delete targets", () => {
    expect(
      updateFoodLogSchema.safeParse({
        id: "00000000-0000-4000-8000-000000000001",
        updatedAt: "2026-12-05T06:00:00.012345+00:00",
        quantity: "1.5",
        mealType: "snack",
      }).success,
    ).toBe(true);
    expect(
      updateFoodLogSchema.safeParse({
        id: "another-user-log",
        updatedAt: "2026-12-05T06:00:00.012345+00:00",
        quantity: "1",
        mealType: "snack",
      }).success,
    ).toBe(false);
  });

  it("requires a displayed row version for food-log deletion", () => {
    expect(deleteFoodLogSchema.safeParse({
      id: "00000000-0000-4000-8000-000000000001",
      updatedAt: "2026-12-05T06:00:00.012345+00:00",
    }).success).toBe(true);
    expect(deleteFoodLogSchema.safeParse({
      id: "00000000-0000-4000-8000-000000000001",
    }).success).toBe(false);
  });
});
