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
): Promise<ProviderSearchResult> {
  if (provider === "usda") {
    throw new FoodProviderConfigurationError(
      "USDA search is disabled for ATHLEAT's local Philippines setup.",
    );
  }

  const localResults = searchLocalPhilippineFoods(query);
  try {
    return { results: [...localResults, ...await searchOpenFoodFacts(query)], errors: {} };
  } catch (error) {
    if (localResults.length > 0 && error instanceof FoodProviderError) {
      return { results: localResults, errors: { open_food_facts: error.message } };
    }
    throw error;
  }
}

export async function getFoodProviderDetail(
  provider: "usda" | "open_food_facts" | "local",
  providerId: string,
) {
  if (provider === "usda") return getUSDAFood(providerId);
  if (provider === "local") {
    const food = getLocalPhilippineFood(providerId);
    if (!food) throw new FoodProviderError("That local food reference could not be found.", 404);
    return food;
  }
  return getOpenFoodFactsFood(providerId);
}

export async function lookupFoodBarcode(barcode: string) {
  return getOpenFoodFactsProduct(barcode);
}

export { FoodProviderError } from "./types";
