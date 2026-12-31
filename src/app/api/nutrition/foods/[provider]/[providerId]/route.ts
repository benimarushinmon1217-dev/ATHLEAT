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
const cancelledResponse = () => new Response(null, { status: 499 });

export async function GET(
  request: Request,
  context: { params: Promise<{ provider: string; providerId: string }> },
) {
  if (request.signal.aborted) return cancelledResponse();

  const user = await getAuthenticatedUser();
  if (request.signal.aborted) return cancelledResponse();
  if (!user) {
    return NextResponse.json({ error: "Sign in to view food details." }, { status: 401 });
  }

  const parsed = paramsSchema.safeParse(await context.params);
  if (request.signal.aborted) return cancelledResponse();
  if (!parsed.success) {
    return NextResponse.json({ error: "The food identifier is invalid." }, { status: 400 });
  }

  try {
    const food = await getFoodProviderDetail(
      parsed.data.provider,
      parsed.data.providerId,
      request.signal,
    );
    if (request.signal.aborted) return cancelledResponse();
    return NextResponse.json(food, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (request.signal.aborted) return cancelledResponse();
    if (error instanceof FoodProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
