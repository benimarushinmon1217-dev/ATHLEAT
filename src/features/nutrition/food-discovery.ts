import type { FoodLog, FoodReference, NutritionUnit } from "@/domain/nutrition/types";

export type DiscoveryRow = Pick<FoodLog,
  "food_item_id" | "source_food_id" | "source" | "food_name_snapshot" |
  "quantity" | "quantity_unit"
>;

export type DiscoveryFood = {
  provider: FoodReference["provider"] | "custom";
  id: string;
  name: string;
  quantity: number;
  unit: NutritionUnit;
  frequency: number;
};

function foodKey(provider: string, id: string) {
  return `${provider}:${id}`;
}

export function summarizeFoodDiscovery(rows: readonly DiscoveryRow[]) {
  const foods = new Map<string, DiscoveryFood>();
  for (const row of rows) {
    if (row.source !== "usda" && row.source !== "open_food_facts" && row.source !== "local" && row.source !== "custom") {
      continue;
    }
    const id = row.source === "custom" ? row.food_item_id : row.source_food_id;
    if (!id) continue;
    const key = foodKey(row.source, id);
    const existing = foods.get(key);
    if (existing) {
      existing.frequency += 1;
    } else {
      foods.set(key, {
        provider: row.source,
        id,
        name: row.food_name_snapshot,
        quantity: row.quantity,
        unit: row.quantity_unit,
        frequency: 1,
      });
    }
  }
  const byRecency = [...foods.values()];
  return {
    recent: byRecency.slice(0, 8),
    frequent: byRecency.filter((food) => food.frequency > 1)
      .sort((left, right) => right.frequency - left.frequency)
      .slice(0, 8),
  };
}

function normalized(value: string) {
  return value.normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");
}

export function rankFoodResults(
  foods: readonly FoodReference[],
  query: string,
  knownFoods: readonly DiscoveryFood[],
  favorites: readonly Pick<DiscoveryFood, "provider" | "id">[] = [],
) {
  const search = normalized(query);
  const frequencies = new Map(knownFoods.map((food) => [foodKey(food.provider, food.id), food.frequency]));
  const favoriteKeys = new Set(favorites.map((food) => foodKey(food.provider, food.id)));
  return foods.map((food) => {
    const name = normalized(food.name);
    const brand = normalized(food.brand ?? "");
    const relevance = food.barcode === search ? 5
      : name === search ? 4
      : name.startsWith(search) ? 3
      : name.includes(search) ? 2
      : brand.includes(search) ? 1 : 0;
    const key = foodKey(food.provider, food.providerId);
    return {
      food,
      relevance,
      localMatch: Number(food.provider === "local" && relevance > 0),
      favorite: Number(favoriteKeys.has(key)),
      frequency: frequencies.get(key) ?? 0,
      completeness: Object.values(food.nutrients).filter((value) => value !== null).length,
    };
  }).sort((left, right) =>
    right.localMatch - left.localMatch ||
    right.relevance - left.relevance ||
    right.favorite - left.favorite ||
    right.frequency - left.frequency ||
    right.completeness - left.completeness
  ).map(({ food }) => food);
}
