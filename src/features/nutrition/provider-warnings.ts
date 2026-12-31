export type NutritionProvider = "usda" | "open_food_facts";

export type ProviderWarning = {
  provider: NutritionProvider;
  message: string;
};

const providers: readonly NutritionProvider[] = ["usda", "open_food_facts"];

export function toProviderWarnings(
  errors?: Partial<Record<NutritionProvider, string>>,
): ProviderWarning[] {
  return providers.flatMap((provider) => {
    const message = errors?.[provider];
    return message ? [{ provider, message }] : [];
  });
}
