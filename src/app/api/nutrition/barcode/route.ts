import { NextResponse } from "next/server";
import { z } from "zod";

import { getAuthenticatedUser } from "@/lib/auth/server";
import { productBarcodePattern } from "@/features/nutrition/barcode-scanner";
import {
  FoodProviderError,
  lookupFoodBarcode,
} from "@/services/food-data";

const barcodeSchema = z.object({ code: z.string().regex(productBarcodePattern) });

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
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
    return NextResponse.json(await lookupFoodBarcode(parsed.data.code), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof FoodProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
