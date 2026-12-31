import { afterEach, describe, expect, it, vi } from "vitest";

import { rankFoodResults } from "@/features/nutrition/food-discovery";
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

  it("returns sourced Philippine banana foods locally without calling Open Food Facts", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await searchFoodProviders("banana", "all");
    expect(result.results).toMatchObject([
      {
        providerId: "philfct-e014-saba",
        name: "Banana, saba",
        nutrientBasis: "per_100g",
        nutrients: { calories: 110, proteinG: 1.1, carbohydratesG: 25.5, fatG: 0.4 },
        attribution: expect.stringContaining("Food ID E014"),
      },
      {
        providerId: "philfct-e015-boiled-saba",
        name: "Banana, saba, boiled",
        nutrients: { calories: 159, proteinG: 1.2, carbohydratesG: 38.6, fatG: 0 },
        attribution: expect.stringContaining("Food ID E015"),
      },
      {
        providerId: "philfct-e011-lakatan",
        nutrients: { calories: 126, proteinG: 1.4, carbohydratesG: 29.6, fatG: 0.2 },
        attribution: expect.stringContaining("Food ID E011"),
      },
      {
        providerId: "philfct-e012-latundan",
        nutrients: { calories: 105, proteinG: 1.2, carbohydratesG: 24.4, fatG: 0.3 },
        attribution: expect.stringContaining("Food ID E012"),
      },
      {
        providerId: "philfct-e008-cavendish-ripe",
        nutrients: { calories: 104, proteinG: 0.9, carbohydratesG: 23.1, fatG: 0.9 },
        attribution: expect.stringContaining("Food ID E008"),
      },
      {
        providerId: "philfct-e101-banana-cue",
        nutrients: { calories: 183, proteinG: 2, carbohydratesG: 37.8, fatG: 2.6 },
        attribution: expect.stringContaining("Food ID E101"),
      },
      {
        providerId: "philfct-e102-turon",
        nutrients: { calories: 259, proteinG: 2.4, carbohydratesG: 48, fatG: 6.4 },
        attribution: expect.stringContaining("Food ID E102"),
      },
    ]);
    expect(result.errors).toEqual({});
    expect(fetchMock).not.toHaveBeenCalled();
    expect(searchLocalPhilippineFoods("saging")).toHaveLength(7);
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

  it.each([
    ["white rice", "philfct-a020", "Cooked white rice"],
    ["pork adobo", "fnri-pork-adobo-vegetables", "Pork adobo with vegetables"],
  ])("ranks sourced home-cooked %s above a synthetic packaged match", (query, providerId, name) => {
    const local = searchLocalPhilippineFoods(query).find((food) => food.providerId === providerId);
    expect(local).toBeDefined();
    const packaged = {
      ...local!,
      provider: "open_food_facts" as const,
      providerId: `synthetic-${providerId}`,
      name: query,
      brand: "Synthetic test brand",
    };

    const ranked = rankFoodResults([packaged, local!], query, []);
    expect(ranked.map(({ provider, providerId: id }) => [provider, id])).toEqual([
      ["local", providerId],
      ["open_food_facts", `synthetic-${providerId}`],
    ]);
    expect(ranked[0]).toMatchObject({ name, attribution: local!.attribution });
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

  it("returns recipe-specific DOST-FNRI home-cooked sinigang and ginataan references", () => {
    expect(searchLocalPhilippineFoods("sinigang").map(({ providerId }) => providerId)).toEqual([
      "fnri-sinigang-na-baboy-miso",
      "fnri-sinigang-na-manok",
    ]);
    expect(searchLocalPhilippineFoods("sinigang na baboy")).toMatchObject([{
      providerId: "fnri-sinigang-na-baboy-miso",
      name: "Sinigang na baboy sa miso",
      servingDescription: "1 source serving: 2 slices meat (60 g), ½ cup vegetables (130 g), ½ cup soup (120 g)",
      nutrientBasis: "per_serving",
      nutrients: { calories: 293, proteinG: 18.3, carbohydratesG: 15.1, fatG: 16.8 },
      attribution: expect.stringContaining("Healthy Recipes for Persons Who Use Drugs"),
    }]);
    expect(searchLocalPhilippineFoods("sinigang na manok")).toMatchObject([{
      providerId: "fnri-sinigang-na-manok",
      name: "Sinigang na manok (with black beans)",
      servingDescription: "1¾ cups with soup (1 recipe serving)",
      nutrientBasis: "per_serving",
      nutrients: { calories: 492, proteinG: 40.8, carbohydratesG: 44.2, fatG: 16.8 },
      attribution: expect.stringContaining("DOST-FNRI Menu Guide Calendar 2016"),
    }]);
    expect(searchLocalPhilippineFoods("ginataang kalabasa")).toMatchObject([{
      providerId: "fnri-pork-veggie-express",
      name: "Pork and vegetables in coconut milk (FNRI recipe)",
      servingDescription: "1 cup (1 recipe serving)",
      nutrientBasis: "per_serving",
      nutrients: { calories: 756, proteinG: 27.9, carbohydratesG: 31, fatG: 57.8 },
      attribution: expect.stringContaining("Pork Veggie Express"),
    }]);
  });

  it("returns a recipe-specific DOST-FNRI tinolang manok serving", () => {
    expect(searchLocalPhilippineFoods("tinola")).toMatchObject([{
      providerId: "fnri-tinolang-manok",
      name: "Tinolang Manok",
      servingDescription: "1 source serving: 2 slices meat (80 g), 1⅓ cups vegetables (90 g), ⅔ cup soup (150 g)",
      nutrientBasis: "per_serving",
      nutrients: { calories: 253, proteinG: 22.8, carbohydratesG: 9.2, fatG: 13.1 },
      attribution: expect.stringContaining("Healthy Recipes for Persons Who Use Drugs"),
    }]);
  });

  it("returns boiled egg and lechon manok references from PhilFCT", () => {
    expect(searchLocalPhilippineFoods("itlog nilaga")).toMatchObject([{
      providerId: "philfct-h004-boiled-egg",
      name: "Boiled chicken egg",
      servingDescription: "100 g edible portion",
      nutrients: { calories: 166, proteinG: 14, carbohydratesG: 0.6, fatG: 12 },
      attribution: expect.stringContaining("Food ID H004"),
    }]);
    expect(searchLocalPhilippineFoods("lechon manok")).toMatchObject([{
      providerId: "philfct-f266-lechon-manok",
      name: "Lechon manok, skin removed",
      servingDescription: "100 g edible portion",
      nutrients: { calories: 162, proteinG: 26.2, carbohydratesG: 2.2, fatG: 5.4 },
      attribution: expect.stringContaining("Food ID F266"),
    }]);
  });

  it("keeps home-cooked recipes tied to their sourced serving sizes", () => {
    expect(searchLocalPhilippineFoods("pancit molo")).toMatchObject([{
      providerId: "philfct-r100-pancit-molo",
      name: "Pancit molo, w/ MLP",
      servingDescription: "100 g edible portion",
      nutrientBasis: "per_100g",
      nutrients: { calories: 93, proteinG: 5, carbohydratesG: 6.3, fatG: 5.3 },
      attribution: expect.stringContaining("Food ID R100"),
    }]);
    expect(searchLocalPhilippineFoods("adobong langka")).toMatchObject([{
      providerId: "fnri-adobong-langka-sitaw",
      name: "Adobong langka at sitaw with ground chicken",
      servingDescription: "1⅓ cups (1 recipe serving)",
      nutrientBasis: "per_serving",
      nutrients: { calories: 215, proteinG: 18.6, carbohydratesG: 15.2, fatG: 8.9 },
      attribution: expect.stringContaining("p. 31"),
    }]);
    expect(searchLocalPhilippineFoods("bangus en tocho")).toMatchObject([{
      providerId: "fnri-bangus-en-tocho-mustasa",
      name: "Bangus en tocho with mustasa",
      servingDescription: "1 slice bangus + ¾ cup vegetables and sauce",
      nutrientBasis: "per_serving",
      nutrients: { calories: 251, proteinG: 21.6, carbohydratesG: 8.2, fatG: 14.6 },
      attribution: expect.stringContaining("p. 14"),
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

  it("keeps sourced home-cooked matches local to avoid extra Open Food Facts requests", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await searchFoodProviders("sinigang", "all");
    expect(result.results[0]).toMatchObject({
      providerId: "fnri-sinigang-na-baboy-miso",
      provider: "local",
    });
    expect(result.errors).toEqual({});
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps tinola and pork sinigang local without provider requests", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    for (const [query, providerId] of [
      ["tinola", "fnri-tinolang-manok"],
      ["sinigang na baboy", "fnri-sinigang-na-baboy-miso"],
    ] as const) {
      const result = await searchFoodProviders(query, "all");
      expect(result.results[0]).toMatchObject({ providerId, provider: "local" });
      expect(result.errors).toEqual({});
    }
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
