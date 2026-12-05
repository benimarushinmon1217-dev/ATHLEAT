import type { FoodReference } from "@/domain/nutrition/types";

export type FoodSearchProvider = "usda" | "open_food_facts" | "all";

export class FoodProviderError extends Error {
  constructor(
    message: string,
    readonly status = 502,
  ) {
    super(message);
    this.name = "FoodProviderError";
  }
}

export class FoodProviderConfigurationError extends FoodProviderError {
  constructor(message: string) {
    super(message, 503);
    this.name = "FoodProviderConfigurationError";
  }
}

export type ProviderSearchResult = {
  results: FoodReference[];
  errors: Partial<Record<"usda" | "open_food_facts", string>>;
};
