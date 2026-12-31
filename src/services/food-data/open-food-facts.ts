import type { FoodReference, Nutrients } from "@/domain/nutrition/types";

import {
  asNonNegativeNumber,
  asRecord,
  asString,
  firstNumber,
  normalizeKilojoulesToKilocalories,
} from "./provider-utils";
import { FoodProviderError } from "./types";

const OPEN_FOOD_FACTS_BASE = "https://world.openfoodfacts.org";
const OPEN_FOOD_FACTS_ATTRIBUTION =
  "Open Food Facts (ODbL), product data may be user-contributed.";
const OPEN_FOOD_FACTS_CONTACT = process.env.OPEN_FOOD_FACTS_CONTACT_EMAIL?.trim();
const FIELDS = [
  "code",
  "product_name",
  "brands",
  "image_front_url",
  "quantity",
  "serving_size",
  "serving_quantity",
  "nutriments",
].join(",");
const SEARCH_CACHE_TTL_MS = 5 * 60_000;
const SEARCH_CACHE_LIMIT = 64;
// 100ms headroom stays below Open Food Facts' 10-searches-per-minute limit.
const SEARCH_RATE_LIMIT_MIN_INTERVAL_MS = 6_100;
const SEARCH_RATE_LIMIT_COOLDOWN_MS = 60_000;
// shortcut: cache and request budget are process-local; use shared storage for multiple app instances.
type PendingSearch = {
  controller: AbortController;
  request: Promise<FoodReference[]>;
  subscribers: number;
  settled: boolean;
};
const searchCache = new Map<
  string,
  { expiresAt: number; results: FoodReference[] }
>();
const pendingSearches = new Map<string, PendingSearch>();
let searchRateLimitedUntil = 0;
let nextSearchRequestAt = 0;
let searchRequestQueue = Promise.resolve();
const searchRateLimitWaiters = new Set<() => void>();

function rateLimitError() {
  return new FoodProviderError(
    "Open Food Facts is temporarily rate-limiting requests. Try again later.",
    429,
  );
}

function throwIfSearchRateLimited() {
  if (searchRateLimitedUntil > Date.now()) throw rateLimitError();
}

function startSearchRateLimitCooldown() {
  searchRateLimitedUntil = Date.now() + SEARCH_RATE_LIMIT_COOLDOWN_MS;
  for (const wake of [...searchRateLimitWaiters]) wake();
}

async function waitForSearchRequestSlot(signal?: AbortSignal) {
  const previous = searchRequestQueue;
  let release!: () => void;
  searchRequestQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;

  try {
    if (signal?.aborted) {
      throw signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
    }
    throwIfSearchRateLimited();

    const waitMs = nextSearchRequestAt - Date.now();
    if (waitMs > 0) {
      await new Promise<void>((resolve, reject) => {
        const timeout: ReturnType<typeof setTimeout> = setTimeout(() => {
          cleanup();
          resolve();
        }, waitMs);
        const cleanup = () => {
          clearTimeout(timeout);
          signal?.removeEventListener("abort", onAbort);
          searchRateLimitWaiters.delete(onRateLimit);
        };
        const fail = (error: unknown) => {
          cleanup();
          reject(error);
        };
        const onAbort = () => {
          fail(
            signal?.reason ?? new DOMException("The operation was aborted.", "AbortError"),
          );
        };
        const onRateLimit = () => {
          fail(rateLimitError());
        };
        searchRateLimitWaiters.add(onRateLimit);
        signal?.addEventListener("abort", onAbort, { once: true });
        if (signal?.aborted) {
          onAbort();
        } else if (searchRateLimitedUntil > Date.now()) {
          onRateLimit();
        }
      });
    }

    if (signal?.aborted) {
      throw signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
    }
    nextSearchRequestAt = Date.now() + SEARCH_RATE_LIMIT_MIN_INTERVAL_MS;
  } finally {
    release();
  }
}

function rememberSearch(key: string, results: FoodReference[]) {
  searchCache.delete(key);
  searchCache.set(key, {
    expiresAt: Date.now() + SEARCH_CACHE_TTL_MS,
    results,
  });
  while (searchCache.size > SEARCH_CACHE_LIMIT) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey === undefined) break;
    searchCache.delete(oldestKey);
  }
}

function waitForSearch(
  key: string,
  entry: PendingSearch,
  signal?: AbortSignal,
) {
  if (signal?.aborted) {
    return Promise.reject(
      signal.reason ?? new DOMException("The operation was aborted.", "AbortError"),
    );
  }

  entry.subscribers += 1;
  return new Promise<FoodReference[]>((resolve, reject) => {
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      signal?.removeEventListener("abort", abort);
      entry.subscribers -= 1;
      if (entry.subscribers === 0 && !entry.settled) {
        if (pendingSearches.get(key) === entry) pendingSearches.delete(key);
        entry.controller.abort(signal?.reason);
      }
    };
    const abort = () => {
      release();
      reject(
        signal?.reason ?? new DOMException("The operation was aborted.", "AbortError"),
      );
    };

    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) {
      abort();
      return;
    }
    entry.request.then(
      (results) => {
        if (released) return;
        release();
        resolve(results);
      },
      (error) => {
        if (released) return;
        release();
        reject(error);
      },
    );
  });
}

function optionalNumber(...values: unknown[]) {
  return firstNumber(...values.map(asNonNegativeNumber));
}

function readNutrients(value: unknown) {
  const data = asRecord(value);
  if (!data) return null;

  const calories100ml = optionalNumber(data["energy-kcal_100ml"]);
  const kilojoules100ml = optionalNumber(data["energy_100ml"]);
  const per100ml: Nutrients = {
    calories:
      calories100ml ??
      (kilojoules100ml === null
        ? null
        : normalizeKilojoulesToKilocalories(kilojoules100ml)),
    proteinG: optionalNumber(data.proteins_100ml),
    carbohydratesG: optionalNumber(data.carbohydrates_100ml),
    fatG: optionalNumber(data.fat_100ml),
  };
  if (Object.values(per100ml).some((item) => item !== null)) {
    return {
      basis: "per_100ml" as const,
      basisQuantity: 100,
      basisUnit: "ml" as const,
      nutrients: per100ml,
    };
  }

  const energyCalories = optionalNumber(
    data["energy-kcal_100g"],
    data["energy-kcal_value"],
  );
  const energyKilojoules = optionalNumber(
    data["energy_100g"],
    data["energy_value"],
  );
  const servingCalories = optionalNumber(data["energy-kcal_serving"]);
  const servingKilojoules = optionalNumber(data["energy_serving"]);
  const per100g: Nutrients = {
    calories:
      energyCalories ??
      (energyKilojoules === null
        ? null
        : normalizeKilojoulesToKilocalories(energyKilojoules)),
    proteinG: optionalNumber(data.proteins_100g),
    carbohydratesG: optionalNumber(data.carbohydrates_100g),
    fatG: optionalNumber(data.fat_100g),
  };

  if (Object.values(per100g).some((item) => item !== null)) {
    return {
      basis: "per_100g" as const,
      basisQuantity: 100,
      basisUnit: "g" as const,
      nutrients: per100g,
    };
  }

  const perServing: Nutrients = {
    calories:
      servingCalories ??
      (servingKilojoules === null
        ? null
        : normalizeKilojoulesToKilocalories(servingKilojoules)),
    proteinG: optionalNumber(data.proteins_serving),
    carbohydratesG: optionalNumber(data.carbohydrates_serving),
    fatG: optionalNumber(data.fat_serving),
  };

  if (!Object.values(perServing).some((item) => item !== null)) return null;
  return {
    basis: "per_serving" as const,
    basisQuantity: 1,
    basisUnit: "serving" as const,
    nutrients: perServing,
  };
}

function readAggregatedNutrition(value: unknown) {
  const aggregate = asRecord(asRecord(value)?.aggregated_set);
  const entries = asRecord(aggregate?.nutrients);
  if (!entries || aggregate?.preparation !== "as_sold") return null;
  const per = aggregate.per;
  if (per !== "100g" && per !== "100ml" && per !== "serving") return null;

  const amount = (key: string, unit: string) => {
    const entry = asRecord(entries[key]);
    if (
      asString(entry?.unit)?.toLowerCase() !== unit ||
      entry?.source === "estimate" ||
      asString(entry?.modifier)
    ) return null;
    return optionalNumber(entry?.value);
  };
  const kilojoules = amount("energy-kj", "kj");
  const nutrients: Nutrients = {
    calories: amount("energy-kcal", "kcal") ??
      (kilojoules === null ? null : normalizeKilojoulesToKilocalories(kilojoules)),
    proteinG: amount("proteins", "g"),
    carbohydratesG: amount("carbohydrates", "g"),
    fatG: amount("fat", "g"),
  };
  if (Object.values(nutrients).every((entry) => entry === null)) return null;
  return {
    basis: per === "100g" ? "per_100g" as const : per === "100ml" ? "per_100ml" as const : "per_serving" as const,
    basisQuantity: per === "serving" ? 1 : 100,
    basisUnit: per === "100g" ? "g" as const : per === "100ml" ? "ml" as const : "serving" as const,
    nutrients,
  };
}

function normalizeProduct(value: unknown): FoodReference | null {
  const product = asRecord(value);
  if (!product) return null;
  const code = asString(product.code);
  const name = asString(product.product_name);
  const nutrition = readAggregatedNutrition(product.nutrition) ?? readNutrients(product.nutriments);
  if (!code || !name || !nutrition) return null;

  const rawServingDescription = asString(product.serving_size);
  const servingUnit = rawServingDescription
    ? /\bml\b/i.test(rawServingDescription)
      ? "ml"
      : /\bg\b/i.test(rawServingDescription)
        ? "g"
        : null
    : null;
  const servingSize = servingUnit
    ? optionalNumber(product.serving_quantity)
    : null;
  const rawImageUrl = asString(product.image_front_url);
  let imageUrl: string | null = null;
  if (rawImageUrl) {
    try {
      const parsedUrl = new URL(rawImageUrl);
      if (
        parsedUrl.protocol === "https:" &&
        parsedUrl.hostname === "images.openfoodfacts.org"
      ) {
        imageUrl = parsedUrl.toString();
      }
    } catch {
      imageUrl = null;
    }
  }

  return {
    provider: "open_food_facts",
    providerId: code,
    name,
    brand: asString(product.brands),
    dataType: null,
    barcode: code,
    imageUrl,
    servingDescription:
      rawServingDescription ??
      asString(product.quantity) ??
      (nutrition.basisUnit === "serving" ? "Per serving" : `Per 100 ${nutrition.basisUnit}`),
    servingSize,
    servingUnit,
    nutrientBasis: nutrition.basis,
    basisQuantity: nutrition.basisQuantity,
    basisUnit: nutrition.basisUnit,
    nutrients: nutrition.nutrients,
    attribution: OPEN_FOOD_FACTS_ATTRIBUTION,
  };
}

const missingBarcode = "No Open Food Facts product matched that barcode.";
const unexpectedResponse = "Open Food Facts returned an unexpected response. Try again later.";

async function fetchOpenFoodFacts(
  url: URL,
  notFoundMessage?: string,
  signal?: AbortSignal,
) {
  if (signal?.aborted) {
    throw signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
  }

  let response: Response;
  try {
    response = await fetch(url, {
      cache: "no-store",
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(8000)])
        : AbortSignal.timeout(8000),
      headers: {
        Accept: "application/json",
        "User-Agent": OPEN_FOOD_FACTS_CONTACT
          ? `ATHLEAT/0.1.0 (${OPEN_FOOD_FACTS_CONTACT})`
          : "ATHLEAT/0.1.0",
      },
    });
  } catch (error) {
    if (signal?.aborted) throw signal.reason ?? error;
    throw new FoodProviderError(
      "Open Food Facts could not be reached. Try again shortly.",
    );
  }

  if (!response.ok) {
    if (response.status === 429 || response.status === 503) {
      startSearchRateLimitCooldown();
    }
    if (response.status === 404 && notFoundMessage) {
      throw new FoodProviderError(notFoundMessage, 404);
    }
    throw new FoodProviderError(
      response.status === 429 || response.status === 503
        ? "Open Food Facts is temporarily rate-limiting requests. Try again later."
        : "Open Food Facts returned an error. Try again later.",
      response.status === 429 ? 429 : 502,
    );
  }
  try {
    return await response.json();
  } catch (error) {
    if (signal?.aborted) throw signal.reason ?? error;
    throw new FoodProviderError(
      "Open Food Facts returned an unreadable response. Try again later.",
    );
  }
}

async function fetchOpenFoodFactsSearch(
  query: string,
  signal?: AbortSignal,
) {
  await waitForSearchRequestSlot(signal);
  throwIfSearchRateLimited();

  const url = new URL(`${OPEN_FOOD_FACTS_BASE}/cgi/search.pl`);
  url.searchParams.set("search_terms", query);
  url.searchParams.set("search_simple", "1");
  url.searchParams.set("action", "process");
  url.searchParams.set("json", "1");
  url.searchParams.set("page_size", "10");
  url.searchParams.set("fields", FIELDS);

  const result = asRecord(await fetchOpenFoodFacts(url, undefined, signal));
  if (!Array.isArray(result?.products)) {
    throw new FoodProviderError(unexpectedResponse);
  }
  return result.products
    .map(normalizeProduct)
    .filter((food): food is FoodReference => !!food);
}

export async function searchOpenFoodFacts(
  query: string,
  signal?: AbortSignal,
) {
  const key = query.trim().replace(/\s+/g, " ").toLowerCase();
  if (signal?.aborted) {
    throw signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
  }
  const cached = searchCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    searchCache.delete(key);
    searchCache.set(key, cached);
    return cached.results;
  }
  if (cached) searchCache.delete(key);
  const pending = pendingSearches.get(key);
  if (pending) return waitForSearch(key, pending, signal);
  throwIfSearchRateLimited();

  const controller = new AbortController();
  const request = fetchOpenFoodFactsSearch(query, controller.signal);
  const entry: PendingSearch = {
    controller,
    request,
    subscribers: 0,
    settled: false,
  };
  pendingSearches.set(key, entry);
  void request.then(
    (results) => {
      entry.settled = true;
      if (pendingSearches.get(key) === entry) pendingSearches.delete(key);
      if (!controller.signal.aborted) rememberSearch(key, results);
    },
    () => {
      entry.settled = true;
      if (pendingSearches.get(key) === entry) pendingSearches.delete(key);
    },
  );
  return waitForSearch(key, entry, signal);
}

export async function getOpenFoodFactsProduct(
  barcode: string,
  signal?: AbortSignal,
) {
  if (!/^\d{8,14}$/.test(barcode)) {
    throw new FoodProviderError("Enter a valid product barcode.", 400);
  }

  const url = new URL(
    `${OPEN_FOOD_FACTS_BASE}/api/v3.6/product/${encodeURIComponent(barcode)}.json`,
  );
  url.searchParams.set("fields", `${FIELDS},nutrition`);
  const result = asRecord(await fetchOpenFoodFacts(url, missingBarcode, signal));
  if (
    result?.status === 0 || result?.status === "0" ||
    result?.status === "failure" || result?.status === "product_not_found"
  ) {
    throw new FoodProviderError(missingBarcode, 404);
  }
  if (
    result?.status !== 1 &&
    result?.status !== "1" &&
    result?.status !== "success"
  ) {
    throw new FoodProviderError(unexpectedResponse);
  }
  if (!asRecord(result.product)) throw new FoodProviderError(unexpectedResponse);
  const food = normalizeProduct(result.product);
  if (!food) {
    throw new FoodProviderError(
      "This product has no usable nutrition values in Open Food Facts.",
      404,
    );
  }
  return food;
}

export async function getOpenFoodFactsFood(
  productCode: string,
  signal?: AbortSignal,
) {
  return getOpenFoodFactsProduct(productCode, signal);
}
