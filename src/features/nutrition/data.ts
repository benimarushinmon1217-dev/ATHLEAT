import type { SupabaseClient } from "@supabase/supabase-js";

import type { CustomFood, FoodLog } from "@/domain/nutrition/types";
import type { Database } from "@/types/database";
import { summarizeFoodDiscovery } from "@/features/nutrition/food-discovery";

export async function loadCustomFoods(
  supabase: SupabaseClient<Database>,
  userId: string,
) {
  const { data, error } = await supabase
    .from("food_items")
    .select("*")
    .eq("user_id", userId)
    .order("name", { ascending: true });

  return {
    foods: (data ?? []) as CustomFood[],
    error,
  };
}

export async function loadFoodLogsForDate(
  supabase: SupabaseClient<Database>,
  userId: string,
  localDate: string,
) {
  const { data, error } = await supabase
    .from("food_logs")
    .select("*")
    .eq("user_id", userId)
    .eq("local_date", localDate)
    .order("logged_at", { ascending: true });

  return {
    logs: (data ?? []) as FoodLog[],
    error,
  };
}

export async function loadFoodDiscovery(
  supabase: SupabaseClient<Database>,
  userId: string,
  since: string,
) {
  const { data, error } = await supabase
    .from("food_logs")
    .select("food_item_id, source_food_id, source, food_name_snapshot, quantity, quantity_unit")
    .eq("user_id", userId)
    .gte("local_date", since)
    .order("local_date", { ascending: false })
    .order("logged_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(200);

  return { ...summarizeFoodDiscovery(data ?? []), error };
}
