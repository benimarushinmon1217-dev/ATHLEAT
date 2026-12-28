import type { FoodReference } from "@/domain/nutrition/types";

const foods: readonly FoodReference[] = [
  {
    provider: "local",
    providerId: "philfct-a020",
    name: "Cooked white rice",
    brand: null,
    dataType: "PhilFCT",
    barcode: null,
    imageUrl: null,
    servingDescription: "100 g cooked",
    servingSize: 100,
    servingUnit: "g",
    nutrientBasis: "per_100g",
    basisQuantity: 100,
    basisUnit: "g",
    nutrients: { calories: 129, proteinG: 2.1, carbohydratesG: 29.7, fatG: 0.2 },
    attribution: "DOST-FNRI PhilFCT: Rice, well-milled, boiled (Food ID A020).",
  },
  {
    provider: "local",
    providerId: "fnri-pork-adobo-vegetables",
    name: "Pork adobo with vegetables",
    brand: null,
    dataType: "DOST-FNRI home-cooked recipe",
    barcode: null,
    imageUrl: null,
    servingDescription: "1 serving (215 g)",
    servingSize: 215,
    servingUnit: "g",
    nutrientBasis: "per_serving",
    basisQuantity: 1,
    basisUnit: "serving",
    nutrients: { calories: 271, proteinG: 18.5, carbohydratesG: 12.5, fatG: 16.3 },
    attribution: "DOST-FNRI, Healthy Recipes for PWUDs: Pork Adobo with Veggies; 1 serving is 215 g.",
  },
  {
    provider: "local",
    providerId: "fnri-chicken-adobo-egg",
    name: "Chicken adobo with egg",
    brand: null,
    dataType: "DOST-FNRI home-cooked recipe",
    barcode: null,
    imageUrl: null,
    servingDescription: "1 serving (180 g)",
    servingSize: 180,
    servingUnit: "g",
    nutrientBasis: "per_serving",
    basisQuantity: 1,
    basisUnit: "serving",
    nutrients: { calories: 268, proteinG: 28, carbohydratesG: 11.8, fatG: 12.1 },
    attribution: "DOST-FNRI, Healthy Recipes for PWUDs, p. 122: Chicken Adobo with Egg; 1 serving is 180 g.",
  },
  {
    provider: "local",
    providerId: "fnri-pork-monggo",
    name: "Pork monggo (white kidney beans)",
    brand: null,
    dataType: "DOST-FNRI home-cooked recipe",
    barcode: null,
    imageUrl: null,
    servingDescription: "1 cup (255 g)",
    servingSize: 255,
    servingUnit: "g",
    nutrientBasis: "per_serving",
    basisQuantity: 1,
    basisUnit: "serving",
    nutrients: { calories: 264, proteinG: 19.4, carbohydratesG: 16.6, fatG: 13.4 },
    attribution: "DOST-FNRI, Healthy Recipes for PWUDs, p. 92: Pork Monggo uses white kidney beans; 1 serving is 1 cup (255 g).",
  },
];

const searchAliases: Record<string, readonly string[]> = {
  "philfct-a020": [
    "rice", "white rice", "cooked rice", "cooked white rice", "boiled rice",
    "steamed rice", "sinaing", "bigas maputi sinaing",
  ],
  "fnri-pork-adobo-vegetables": ["adobo", "pork adobo", "adobong baboy", "pork adobo with vegetables"],
  "fnri-chicken-adobo-egg": ["chicken adobo with egg", "chicken adobo", "adobong manok", "adobong manok with egg"],
  "fnri-pork-monggo": ["pork monggo", "monggo", "munggo", "monggo guisado"],
};

function normalized(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9\s]/g, " ").trim().replace(/\s+/g, " ");
}

export function searchLocalPhilippineFoods(query: string) {
  const search = normalized(query);
  if (search.length < 2) return [];
  return foods.filter(({ providerId }) =>
    searchAliases[providerId]?.some((alias) => normalized(alias).startsWith(search)),
  );
}

export function getLocalPhilippineFood(providerId: string) {
  return foods.find((food) => food.providerId === providerId) ?? null;
}
