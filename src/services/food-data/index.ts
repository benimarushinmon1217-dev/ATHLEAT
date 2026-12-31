import {
  getOpenFoodFactsFood,
  getOpenFoodFactsProduct,
  searchOpenFoodFacts,
} from "./open-food-facts";
import { getUSDAFood } from "./usda";
import {
  getLocalPhilippineFood,
  searchLocalPhilippineFoods,
} from "./local-philippines";
import {
  FoodProviderError,
  FoodProviderConfigurationError,
  type FoodSearchProvider,
  type ProviderSearchResult,
} from "./types";

export async function searchFoodProviders(
  query: string,
  provider: FoodSearchProvider,
  signal?: AbortSignal,
): Promise<ProviderSearchResult> {
  if (provider === "usda") {
    throw new FoodProviderConfigurationError(
      "USDA search is disabled for ATHLEAT's local Philippines setup.",
    );
  }

  if (provider === "open_food_facts") {
    return { results: await searchOpenFoodFacts(query, signal), errors: {} };
  }

  const localResults = searchLocalPhilippineFoods(query);
  // shortcut: local hits omit packaged matches, add an on-demand OFF path if users need both.
  if (localResults.length > 0) return { results: localResults, errors: {} };
  return { results: await searchOpenFoodFacts(query, signal), errors: {} };
}

export async function getFoodProviderDetail(
  provider: "usda" | "open_food_facts" | "local",
  providerId: string,
  signal?: AbortSignal,
) {
  if (provider === "usda") return getUSDAFood(providerId, signal);
  if (provider === "local") {
    const food = getLocalPhilippineFood(providerId);
    if (!food) throw new FoodProviderError("That local food reference could not be found.", 404);
    return food;
  }
  return getOpenFoodFactsFood(providerId, signal);
}

export async function lookupFoodBarcode(barcode: string, signal?: AbortSignal) {
  return getOpenFoodFactsProduct(barcode, signal);
}

export { FoodProviderError } from "./types";
