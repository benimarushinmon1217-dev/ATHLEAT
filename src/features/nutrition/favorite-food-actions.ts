"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { roundNutrition } from "@/domain/nutrition/calculations";
import type { NutritionActionResult } from "@/features/nutrition/actions";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const identity = z.discriminatedUnion("provider", [
  z.object({ provider: z.literal("custom"), id: z.uuid().transform((id) => id.toLowerCase()) }),
  z.object({ provider: z.literal("usda"), id: z.string().regex(/^\d{1,20}$/) }),
  z.object({ provider: z.literal("open_food_facts"), id: z.string().regex(/^\d{8,14}$/) }),
  z.object({ provider: z.literal("local"), id: z.string().regex(/^(philfct|fnri)-[a-z0-9-]{1,58}$/) }),
]);

const favorite = z.object({
  name: z.string().trim().min(1).max(160),
  quantity: z.number().min(0.001).max(10000),
  unit: z.enum(["g", "ml", "serving"]),
});
const expectedUpdatedAt = z.string().datetime({ offset: true });
const saveFavorite = z.intersection(identity, z.intersection(favorite, z.object({
  expectedUpdatedAt: expectedUpdatedAt.nullable().optional(),
})));
const removal = z.intersection(identity, z.intersection(favorite, z.object({
  expectedUpdatedAt,
})));

export async function saveFavoriteFood(input: unknown): Promise<NutritionActionResult> {
  const parsed = saveFavorite.safeParse(input);
  if (!parsed.success || (
    parsed.data.provider === "custom" && parsed.data.unit !== "serving"
  )) return { ok: false, error: "Enter a valid default portion before saving this favorite." };

  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: "Sign in to save favorite foods." };
  const supabase = await createSupabaseServerClient();
  const { id, provider, expectedUpdatedAt: displayedVersion } = parsed.data;
  let name = parsed.data.name;
  if (provider === "custom") {
    const { data, error } = await supabase.from("food_items")
      .select("name").eq("id", id).eq("user_id", user.id).maybeSingle();
    if (error || !data) return { ok: false, error: "That custom food is no longer available." };
    name = data.name;
  }

  const values = {
    user_id: user.id,
    provider,
    provider_id: id,
    food_item_id: provider === "custom" ? id : null,
    name,
    quantity: roundNutrition(parsed.data.quantity),
    quantity_unit: parsed.data.unit,
  };
  if (displayedVersion) {
    const { data, error } = await supabase.from("food_favorites").update(values)
      .eq("user_id", user.id)
      .eq("provider", provider)
      .eq("provider_id", id)
      .eq("updated_at", displayedVersion)
      .select("provider_id")
      .maybeSingle();
    if (error) return { ok: false, error: "This favorite could not be saved. Try again." };
    if (!data) return { ok: false, error: "This favorite changed in another session. Refresh and try again." };
  } else {
    const { error } = await supabase.from("food_favorites").insert(values);
    if (error?.code === "23505") {
      return { ok: false, error: "This favorite changed in another session. Refresh and try again." };
    }
    if (error) return { ok: false, error: "This favorite could not be saved. Try again." };
  }
  revalidatePath("/nutrition");
  revalidatePath("/");
  return { ok: true };
}

export async function removeFavoriteFood(input: unknown): Promise<NutritionActionResult> {
  const food = removal.safeParse(input);
  if (!food.success) return { ok: false, error: "Choose a valid favorite food." };
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: "Sign in to manage favorite foods." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("food_favorites").delete()
    .eq("user_id", user.id)
    .eq("provider", food.data.provider)
    .eq("provider_id", food.data.id)
    .eq("name", food.data.name)
    .eq("quantity", food.data.quantity)
    .eq("quantity_unit", food.data.unit)
    .eq("updated_at", food.data.expectedUpdatedAt)
    .select("provider_id")
    .maybeSingle();
  if (error) return { ok: false, error: "This favorite could not be removed. Try again." };
  if (!data) return { ok: false, error: "This favorite changed in another session. Refresh and try again." };
  revalidatePath("/nutrition");
  revalidatePath("/");
  return { ok: true };
}
