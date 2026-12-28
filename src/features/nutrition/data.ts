import type { SupabaseClient } from "@supabase/supabase-js";

import type { CustomFood, FoodLog } from "@/domain/nutrition/types";
import type { Database } from "@/types/database";
import { summarizeFoodDiscovery } from "@/features/nutrition/food-discovery";
import { fetchAllPages } from "@/lib/supabase/paginated-read";

export async function loadCustomFoods(
  supabase: SupabaseClient<Database>,
  userId: string,
) {
  const { data, error } = await fetchAllPages((from, to) =>
    supabase
      .from("food_items")
      .select("*")
      .eq("user_id", userId)
      .order("name", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to),
  );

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
  const { data, error } = await fetchAllPages((from, to) =>
    supabase
      .from("food_logs")
      .select("*")
      .eq("user_id", userId)
      .eq("local_date", localDate)
      .order("logged_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to),
  );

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
  const { data, error } = await fetchAllPages((from, to) =>
    supabase
      .from("food_logs")
      .select("food_item_id, source_food_id, source, food_name_snapshot, quantity, quantity_unit")
      .eq("user_id", userId)
      .gte("local_date", since)
      .order("local_date", { ascending: false })
      .order("logged_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to),
  );

  return { ...summarizeFoodDiscovery(data ?? []), error };
}
