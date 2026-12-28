import { afterEach, describe, expect, it, vi } from "vitest";

import { getFoodProviderDetail, searchFoodProviders } from "@/services/food-data";
import { getLocalPhilippineFood, searchLocalPhilippineFoods } from "./local-philippines";

afterEach(() => vi.unstubAllGlobals());

describe("Philippine home-cooked food references", () => {
  it("returns cooked white rice from the Philippine Food Composition Table", () => {
    const [rice] = searchLocalPhilippineFoods("white rice");
    expect(rice).toMatchObject({
      provider: "local",
      providerId: "philfct-a020",
      name: "Cooked white rice",
      servingDescription: "100 g cooked",
      nutrients: { calories: 129, proteinG: 2.1, carbohydratesG: 29.7, fatG: 0.2 },
      attribution: expect.stringContaining("Food ID A020"),
    });
    expect(searchLocalPhilippineFoods("fried rice")).toEqual([]);
  });

  it("returns a clearly named DOST-FNRI pork adobo recipe portion", async () => {
    const [adobo] = searchLocalPhilippineFoods("pork adobo");
    expect(adobo).toMatchObject({
      providerId: "fnri-pork-adobo-vegetables",
      name: "Pork adobo with vegetables",
      servingDescription: "1 serving (215 g)",
      nutrientBasis: "per_serving",
      nutrients: { calories: 271, proteinG: 18.5, carbohydratesG: 12.5, fatG: 16.3 },
      attribution: expect.stringContaining("DOST-FNRI"),
    });
    expect(getLocalPhilippineFood("fnri-pork-adobo-vegetables")).toEqual(adobo);
    await expect(getFoodProviderDetail("local", "unknown")).rejects.toMatchObject({ status: 404 });
  });

  it("keeps local results available when Open Food Facts is rate-limited", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      Response.json({ message: "temporarily limited" }, { status: 429 }),
    ));

    const result = await searchFoodProviders("pork adobo", "all");
    expect(result.results.map(({ providerId }) => providerId)).toEqual([
      "fnri-pork-adobo-vegetables",
    ]);
    expect(result.errors.open_food_facts).toContain("temporarily rate-limiting");
  });
});
