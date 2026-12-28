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

  it("returns sourced chicken adobo and pork monggo portions", () => {
    expect(searchLocalPhilippineFoods("chicken adobo")).toMatchObject([{
      providerId: "fnri-chicken-adobo-egg",
      name: "Chicken adobo with egg",
      servingDescription: "1 serving (180 g)",
      nutrientBasis: "per_serving",
      nutrients: { calories: 268, proteinG: 28, carbohydratesG: 11.8, fatG: 12.1 },
      attribution: expect.stringContaining("DOST-FNRI"),
    }]);
    expect(searchLocalPhilippineFoods("munggo")).toMatchObject([{
      providerId: "fnri-pork-monggo",
      name: "Pork monggo (white kidney beans)",
      servingDescription: "1 cup (255 g)",
      nutrientBasis: "per_serving",
      nutrients: { calories: 264, proteinG: 19.4, carbohydratesG: 16.6, fatG: 13.4 },
      attribution: expect.stringContaining("p. 92: Pork Monggo uses white kidney beans"),
    }]);
  });

  it("does not query Open Food Facts when an all-provider search has a local match", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await searchFoodProviders("pork adobo", "all");
    expect(result.results.map(({ providerId }) => providerId)).toEqual([
      "fnri-pork-adobo-vegetables",
    ]);
    expect(result.errors).toEqual({});
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("honors an explicit Open Food Facts provider request for local aliases", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ products: [] }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await searchFoodProviders("pork adobo", "open_food_facts");
    expect(result.results).toEqual([]);
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
