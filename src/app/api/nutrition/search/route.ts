import { NextResponse } from "next/server";
import { z } from "zod";

import { getAuthenticatedUser } from "@/lib/auth/server";
import {
  FoodProviderError,
  searchFoodProviders,
} from "@/services/food-data";

const searchQuerySchema = z.object({
  q: z.string().trim().min(2).max(160),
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
    const result = await searchFoodProviders(
      parsed.data.q,
      parsed.data.provider,
      request.signal,
    );
    if (request.signal.aborted) return new Response(null, { status: 499 });
    return NextResponse.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    if (error instanceof FoodProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
