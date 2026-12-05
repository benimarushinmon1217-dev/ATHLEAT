import { NextResponse } from "next/server";
import { z } from "zod";

import { FoodEstimationError, interpretFoodDescription } from "@/services/nutrition/food-estimation";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { consumeAiQuota } from "@/services/ai/rate-limit";

const requestSchema = z.object({
  description: z.string().trim().min(1).max(1200),
});

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to estimate a meal." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Enter a food description to estimate." },
      { status: 400 },
    );
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Describe a meal using no more than 1,200 characters." },
      { status: 400 },
    );
  }

  const retryAfter = await consumeAiQuota();
  if (retryAfter === null) {
    return NextResponse.json({ error: "AI usage limits are temporarily unavailable. You can still use food search." }, { status: 503 });
  }
  if (retryAfter > 0) {
    return NextResponse.json(
      { error: "AI request limit reached. Try again in a few minutes or use food search." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  try {
    const foods = await interpretFoodDescription(parsed.data.description);
    return NextResponse.json(
      { foods },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof FoodEstimationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[nutrition] meal interpretation failed", error);
    return NextResponse.json(
      { error: "Meal interpretation failed. Try again or use food search." },
      { status: 502 },
    );
  }
}
