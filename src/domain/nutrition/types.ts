export type FoodProvider = "usda" | "open_food_facts" | "local";
export type FoodSource =
  | FoodProvider
  | "custom"
  | "ai_estimated"
  | "user_estimated";
export type MealType = "breakfast" | "lunch" | "dinner" | "snack";
export type NutrientBasis = "per_100g" | "per_100ml" | "per_serving";
export type NutritionUnit = "g" | "ml" | "serving";

export type Nutrients = {
  calories: number | null;
  proteinG: number | null;
  carbohydratesG: number | null;
  fatG: number | null;
};

export type FoodReference = {
  provider: FoodProvider;
  providerId: string;
  name: string;
  brand: string | null;
  dataType: string | null;
  barcode: string | null;
  imageUrl: string | null;
  servingDescription: string;
  servingSize: number | null;
  servingUnit: "g" | "ml" | "piece" | null;
  nutrientBasis: NutrientBasis;
  basisQuantity: number;
  basisUnit: NutritionUnit;
  nutrients: Nutrients;
  attribution: string;
};

export type CustomFood = {
  id: string;
  user_id: string;
  name: string;
  brand: string | null;
  serving_description: string;
  serving_size: number;
  serving_unit: "g" | "ml" | "piece";
  calories: number | null;
  protein_g: number | null;
  carbohydrates_g: number | null;
  fat_g: number | null;
  source_attribution: string;
  created_at: string;
  updated_at: string;
};

export type FoodLog = {
  id: string;
  user_id: string;
  food_item_id: string | null;
  food_name_snapshot: string;
  brand_snapshot: string | null;
  source: FoodSource;
  data_type_snapshot: string | null;
  source_food_id: string | null;
  barcode: string | null;
  source_attribution: string;
  meal_type: MealType;
  serving_description: string;
  serving_size: number | null;
  serving_unit: "g" | "ml" | "piece" | null;
  nutrient_basis: NutrientBasis;
  basis_quantity: number;
  basis_unit: NutritionUnit;
  basis_calories: number | null;
  basis_protein_g: number | null;
  basis_carbohydrates_g: number | null;
  basis_fat_g: number | null;
  quantity: number;
  quantity_unit: NutritionUnit;
  calories: number | null;
  protein_g: number | null;
  carbohydrates_g: number | null;
  fat_g: number | null;
  estimation_confidence: "low" | "medium" | "high" | null;
  estimation_note: string | null;
  logged_at: string;
  local_date: string;
  timezone: string;
  created_at: string;
  updated_at: string;
};

export type DailyTargetValues = {
  calories: number;
  protein_g: number;
  carbohydrates_g: number;
  fat_g: number;
};
