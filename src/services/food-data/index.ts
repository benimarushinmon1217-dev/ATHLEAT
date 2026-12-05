import type { FoodReference } from "@/domain/nutrition/types";

import {
  getOpenFoodFactsFood,
  getOpenFoodFactsProduct,
  searchOpenFoodFacts,
} from "./open-food-facts";
import { getUSDAFood, searchUSDAFoods } from "./usda";
import {
  FoodProviderError,
  type FoodSearchProvider,
  type ProviderSearchResult,
} from "./types";

export async function searchFoodProviders(
  query: string,
  provider: FoodSearchProvider,
): Promise<ProviderSearchResult> {
  if (provider === "usda") {
    return { results: await searchUSDAFoods(query), errors: {} };
  }
  if (provider === "open_food_facts") {
    return { results: await searchOpenFoodFacts(query), errors: {} };
  }

  const [usda, off] = await Promise.allSettled([
    searchUSDAFoods(query),
    searchOpenFoodFacts(query),
  ]);
  const results: FoodReference[] = [];
  const errors: ProviderSearchResult["errors"] = {};

  if (usda.status === "fulfilled") {
    results.push(...usda.value);
  } else if (usda.reason instanceof FoodProviderError) {
    errors.usda = usda.reason.message;
  } else {
    throw usda.reason;
  }

  if (off.status === "fulfilled") {
    results.push(...off.value);
  } else if (off.reason instanceof FoodProviderError) {
    errors.open_food_facts = off.reason.message;
  } else {
    throw off.reason;
  }

  return { results, errors };
}

export async function getFoodProviderDetail(
  provider: "usda" | "open_food_facts",
  providerId: string,
) {
  return provider === "usda"
    ? getUSDAFood(providerId)
    : getOpenFoodFactsFood(providerId);
}

export async function lookupFoodBarcode(barcode: string) {
  return getOpenFoodFactsProduct(barcode);
}

export { FoodProviderError } from "./types";
