import type { SupabaseClient } from "@supabase/supabase-js";

import type { DiscoveryFood } from "@/features/nutrition/food-discovery";
import type { Database } from "@/types/database";

export type FavoriteFood = Pick<DiscoveryFood, "provider" | "id" | "name" | "quantity" | "unit"> & {
  updatedAt: string;
};

export async function loadFavoriteFoods(supabase: SupabaseClient<Database>, userId: string, limit = 200) {
  const { data, error } = await supabase
    .from("food_favorites")
    .select("provider, provider_id, name, quantity, quantity_unit, updated_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("provider")
    .order("provider_id")
    .limit(limit);

  const foods: FavoriteFood[] = (data ?? []).map((row) => ({
    provider: row.provider,
    id: row.provider_id,
    name: row.name,
    quantity: row.quantity,
    unit: row.quantity_unit,
    updatedAt: row.updated_at,
  }));
  return { foods, error };
}
