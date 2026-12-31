import { NextResponse } from "next/server";
import { z } from "zod";

import { getAuthenticatedUser } from "@/lib/auth/server";
import { productBarcodePattern } from "@/features/nutrition/barcode-scanner";
import {
  FoodProviderError,
  lookupFoodBarcode,
} from "@/services/food-data";

const barcodeSchema = z.object({ code: z.string().regex(productBarcodePattern) });
const cancelledResponse = () => new Response(null, { status: 499 });

export async function GET(request: Request) {
  if (request.signal.aborted) return cancelledResponse();

  const user = await getAuthenticatedUser();
  if (request.signal.aborted) return cancelledResponse();
  if (!user) {
    return NextResponse.json({ error: "Sign in to look up products." }, { status: 401 });
  }

  const parsed = barcodeSchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a product barcode containing 8 to 14 digits." },
      { status: 400 },
    );
  }

  try {
    const food = await lookupFoodBarcode(parsed.data.code, request.signal);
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
