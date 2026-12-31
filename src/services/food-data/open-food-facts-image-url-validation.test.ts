import { afterEach, describe, expect, it, vi } from "vitest";

import { getOpenFoodFactsProduct } from "@/services/food-data/open-food-facts";

const product = (imageFrontUrl: string) => ({
  status: 1,
  product: {
    code: "12345678",
    product_name: "Example packaged food",
    image_front_url: imageFrontUrl,
    nutriments: {
      "energy-kcal_100g": 250,
      proteins_100g: 8,
      carbohydrates_100g: 40,
      fat_100g: 5,
    },
  },
});

describe("Open Food Facts product image URLs", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["https://images.openfoodfacts.org/images/products/1.jpg", "https://images.openfoodfacts.org/images/products/1.jpg"],
    ["http://images.openfoodfacts.org/images/products/1.jpg", null],
    ["https://other.example/images/products/1.jpg", null],
    ["https://images.openfoodfacts.org.attacker.example/images/products/1.jpg", null],
    ["https://images.openfoodfacts.org@attacker.example/images/products/1.jpg", null],
    ["javascript:alert(1)", null],
  ])("accepts only the exact HTTPS image host for %s", async (imageFrontUrl, expected) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json(product(imageFrontUrl))),
    );

    await expect(getOpenFoodFactsProduct("12345678")).resolves.toMatchObject({
      imageUrl: expected,
    });
  });
});
