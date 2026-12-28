import { NextResponse } from "next/server";
import { z } from "zod";

import { getAuthenticatedUser } from "@/lib/auth/server";
import {
  FoodProviderError,
  getFoodProviderDetail,
} from "@/services/food-data";

const paramsSchema = z.object({
  provider: z.enum(["usda", "open_food_facts", "local"]),
  providerId: z.string().min(1).max(64),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ provider: string; providerId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to view food details." }, { status: 401 });
  }

  const parsed = paramsSchema.safeParse(await context.params);
  if (!parsed.success) {
    return NextResponse.json({ error: "The food identifier is invalid." }, { status: 400 });
  }

  try {
    const food = await getFoodProviderDetail(
      parsed.data.provider,
      parsed.data.providerId,
    );
    return NextResponse.json(food, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof FoodProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
