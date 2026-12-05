import { NextResponse } from "next/server";
import { z } from "zod";

import { getAuthenticatedUser } from "@/lib/auth/server";
import {
  FoodProviderError,
  searchFoodProviders,
} from "@/services/food-data";

const searchQuerySchema = z.object({
  q: z.string().trim().min(2).max(100),
  provider: z.enum(["usda", "open_food_facts", "all"]).default("all"),
});

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to search foods." }, { status: 401 });
  }

  const parsed = searchQuerySchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter at least two characters to search foods." },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(
      await searchFoodProviders(parsed.data.q, parsed.data.provider),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof FoodProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
