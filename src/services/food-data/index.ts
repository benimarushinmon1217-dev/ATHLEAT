import {
  getOpenFoodFactsFood,
  getOpenFoodFactsProduct,
  searchOpenFoodFacts,
} from "./open-food-facts";
import { getUSDAFood } from "./usda";
import {
  FoodProviderConfigurationError,
  type FoodSearchProvider,
  type ProviderSearchResult,
} from "./types";

export async function searchFoodProviders(
  query: string,
  provider: FoodSearchProvider,
): Promise<ProviderSearchResult> {
  if (provider === "usda") {
    throw new FoodProviderConfigurationError(
      "USDA search is disabled for ATHLEAT's local Philippines setup.",
    );
  }

  return { results: await searchOpenFoodFacts(query), errors: {} };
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
