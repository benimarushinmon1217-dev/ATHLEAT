import type { NutritionUnit } from "@/domain/nutrition/types";

const numberWords: Readonly<Record<string, number>> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};
const amountToken = "(?:\\d+\\s*\\/\\s*\\d+|\\d*\\.\\d+|\\d+|one|two|three|four|five|six|seven|eight|nine|ten|an?)";
const namedUnit = "(g|grams?|kg|kilograms?|ml|milliliters?|millilitres?|l|liters?|litres?|servings?|slices?|pieces?|cups?|tablespoons?|teaspoons?)";
const amountWithUnit = new RegExp(`^(${amountToken})\\s*${namedUnit}(?=\\s|$)\\s*(?:of\\s+)?`, "i");
const standaloneAmount = new RegExp(`^(${amountToken})\\s+`, "i");
const separator = new RegExp(`[;,\\n]+|\\s+with\\s+|\\s+and\\s+(?=${amountToken}(?:\\s|${namedUnit.slice(1, -1)}))`, "i");

export type DescribedFood = {
  foodName: string;
  quantity: number | null;
  unit: NutritionUnit | null;
  originalUnit: string | null;
};

export const MAX_FOODS_PER_DESCRIPTION_REVIEW = 12;

function parseAmount(token: string) {
  const normalized = token.toLowerCase().replace(/\s/g, "");
  if (normalized in numberWords) return numberWords[normalized];
  const [first, denominator] = normalized.split("/");
  const value = denominator ? Number(first) / Number(denominator) : Number(first);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function parseFoodDescription(description: string): DescribedFood[] {
  return description.split(separator)
    .map((phrase) => phrase.trim())
    .filter(Boolean)
    .map((phrase) => {
      const match = amountWithUnit.exec(phrase) ?? standaloneAmount.exec(phrase);
      const foodName = match ? phrase.slice(match[0].length).trim() : phrase;
      let quantity = match ? parseAmount(match[1]) : null;
      const originalUnit = match?.[2]?.toLowerCase() ?? null;
      let unit: NutritionUnit | null = null;
      if (originalUnit && /^(g|grams?|kg|kilograms?)$/.test(originalUnit)) {
        unit = "g";
        if (quantity !== null && /^(kg|kilograms?)$/.test(originalUnit)) quantity *= 1000;
      } else if (originalUnit && /^(ml|milliliters?|millilitres?|l|liters?|litres?)$/.test(originalUnit)) {
        unit = "ml";
        if (quantity !== null && /^(l|liters?|litres?)$/.test(originalUnit)) quantity *= 1000;
      } else if (originalUnit?.startsWith("serving")) {
        unit = "serving";
      }
      return { foodName, quantity, unit, originalUnit };
    });
}

export function getFoodDescriptionReview(description: string) {
  const foods = parseFoodDescription(description);
  return {
    foods: foods.slice(0, MAX_FOODS_PER_DESCRIPTION_REVIEW),
    omittedCount: Math.max(0, foods.length - MAX_FOODS_PER_DESCRIPTION_REVIEW),
  };
}
