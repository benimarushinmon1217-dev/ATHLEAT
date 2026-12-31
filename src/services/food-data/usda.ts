import type { FoodReference, Nutrients } from "@/domain/nutrition/types";
import { getUSDAFoodDataCentralApiKey } from "@/lib/env";

import {
  asArray,
  asNonNegativeNumber,
  asRecord,
  asString,
  normalizeKilojoulesToKilocalories,
} from "./provider-utils";
import {
  FoodProviderConfigurationError,
  FoodProviderError,
} from "./types";

const USDA_API_BASE = "https://api.nal.usda.gov/fdc/v1";
const USDA_ATTRIBUTION =
  "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central.";

type ParsedNutrients = Nutrients;

function getNutrientId(entry: Record<string, unknown>) {
  const nested = asRecord(entry.nutrient);
  const id = entry.nutrientId ?? nested?.id ?? entry.number;
  return typeof id === "number" || typeof id === "string" ? String(id) : "";
}

function getNutrientAmount(entry: Record<string, unknown>) {
  return asNonNegativeNumber(entry.amount ?? entry.value);
}

function normalizeFdcNutrients(value: unknown): ParsedNutrients {
  let calories: number | null = null;
  let kilojoules: number | null = null;
  let proteinG: number | null = null;
  let carbohydratesG: number | null = null;
  let fatG: number | null = null;

  for (const entryValue of asArray(value)) {
    const entry = asRecord(entryValue);
    if (!entry) continue;

    const id = getNutrientId(entry);
    const amount = getNutrientAmount(entry);
    if (amount === null) continue;

    if (["1008", "208"].includes(id)) calories = amount;
    else if (["1062", "268"].includes(id)) kilojoules = amount;
    else if (["1003", "203"].includes(id)) proteinG = amount;
    else if (["1005", "205"].includes(id)) carbohydratesG = amount;
    else if (["1004", "204"].includes(id)) fatG = amount;
  }

  return {
    calories:
      calories ?? (kilojoules === null
        ? null
        : normalizeKilojoulesToKilocalories(kilojoules)),
    proteinG,
    carbohydratesG,
    fatG,
  };
}

function hasNutrients(nutrients: Nutrients) {
  return Object.values(nutrients).some((value) => value !== null);
}

function normalizeFood(value: unknown): FoodReference | null {
  const food = asRecord(value);
  if (!food) return null;

  const providerId = food.fdcId;
  if (
    (typeof providerId !== "number" && typeof providerId !== "string") ||
    !/^\d+$/.test(String(providerId))
  ) {
    return null;
  }

  const nutrients = normalizeFdcNutrients(
    food.foodNutrients ?? food.foodNutrientDerivation,
  );
  const name = asString(food.description);
  if (!name) return null;

  return {
    provider: "usda",
    providerId: String(providerId),
    name,
    brand: asString(food.brandOwner ?? food.brandName),
    dataType: asString(food.dataType),
    barcode: null,
    imageUrl: null,
    servingDescription: "Per 100 g",
    servingSize: null,
    servingUnit: null,
    nutrientBasis: "per_100g",
    basisQuantity: 100,
    basisUnit: "g",
    nutrients,
    attribution: USDA_ATTRIBUTION,
  };
}

async function request(
  path: string,
  init?: RequestInit,
  signal?: AbortSignal,
): Promise<unknown> {
  if (signal?.aborted) {
    throw signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
  }

  const apiKey = getUSDAFoodDataCentralApiKey();
  if (!apiKey) {
    throw new FoodProviderConfigurationError(
      "USDA search is not configured. Add USDA_FDC_API_KEY to the server environment.",
    );
  }

  const url = new URL(`${USDA_API_BASE}/${path}`);
  url.searchParams.set("api_key", apiKey);

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(8000)])
        : AbortSignal.timeout(8000),
      headers: {
        Accept: "application/json",
        ...init?.headers,
      },
    });
  } catch (error) {
    if (signal?.aborted) throw signal.reason ?? error;
    throw new FoodProviderError(
      "USDA FoodData Central could not be reached. Try again shortly.",
    );
  }

  if (!response.ok) {
    throw new FoodProviderError(
      response.status === 429
        ? "USDA FoodData Central is rate-limiting requests. Try again later."
        : "USDA FoodData Central returned an error. Try again later.",
      response.status === 429 ? 429 : 502,
    );
  }

  try {
    return await response.json();
  } catch (error) {
    if (signal?.aborted) throw signal.reason ?? error;
    throw new FoodProviderError(
      "USDA FoodData Central returned an unreadable response. Try again later.",
    );
  }
}

export async function searchUSDAFoods(query: string) {
  const result = await request("foods/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query,
      pageSize: 10,
      dataType: ["Foundation", "SR Legacy", "Survey (FNDDS)", "Branded"],
    }),
  });
  const record = asRecord(result);
  if (!Array.isArray(record?.foods)) {
    throw new FoodProviderError(
      "USDA FoodData Central returned an unexpected response. Try again later.",
    );
  }
  return record.foods
    .map(normalizeFood)
    .filter((food): food is FoodReference => !!food && hasNutrients(food.nutrients));
}

export async function getUSDAFood(fdcId: string, signal?: AbortSignal) {
  if (!/^\d+$/.test(fdcId)) {
    throw new FoodProviderError("The USDA food identifier is invalid.", 400);
  }

  const food = normalizeFood(
    await request(`food/${encodeURIComponent(fdcId)}`, undefined, signal),
  );
  if (!food || !hasNutrients(food.nutrients)) {
    throw new FoodProviderError("USDA food information was incomplete.");
  }
  return food;
}
