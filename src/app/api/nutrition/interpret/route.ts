import { NextResponse } from "next/server";
import { z } from "zod";

import { FoodEstimationError, interpretFoodDescription } from "@/services/nutrition/food-estimation";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { consumeAiQuota } from "@/services/ai/rate-limit";

const MAX_BODY_BYTES = 16_000;
const cancelledResponse = () => new Response(null, { status: 499 });

async function readBoundedJson(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return { body: null, tooLarge: false, invalid: true };
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return { body: null, tooLarge: true, invalid: false };
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return {
      body: JSON.parse(new TextDecoder().decode(bytes)) as unknown,
      tooLarge: false,
      invalid: false,
    };
  } catch {
    return { body: null, tooLarge: false, invalid: true };
  }
}

const requestSchema = z.object({
  description: z.string().trim().min(1).max(1200),
});

export async function POST(request: Request) {
  if (request.signal.aborted) return cancelledResponse();

  const user = await getAuthenticatedUser();
  if (request.signal.aborted) return cancelledResponse();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to estimate a meal." },
      { status: 401 },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "The request is too large. Shorten your description and try again." },
      { status: 413 },
    );
  }

  const bodyResult = await readBoundedJson(request);
  if (request.signal.aborted) return cancelledResponse();
  if (bodyResult.tooLarge) {
    return NextResponse.json(
      { error: "The request is too large. Shorten your description and try again." },
      { status: 413 },
    );
  }
  if (bodyResult.invalid) {
    return NextResponse.json(
      { error: "Enter a food description to estimate." },
      { status: 400 },
    );
  }
  const parsed = requestSchema.safeParse(bodyResult.body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Describe a meal using no more than 1,200 characters." },
      { status: 400 },
    );
  }

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      {
        error: "AI meal interpretation is not configured. Food search and manual logging remain available.",
      },
      { status: 503 },
    );
  }

  if (request.signal.aborted) return cancelledResponse();
  // shortcut: abort after quota starts may spend one attempt; safe refunds need a transactional RPC.
  const retryAfter = await consumeAiQuota();
  if (request.signal.aborted) return cancelledResponse();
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
    const foods = await interpretFoodDescription(parsed.data.description, request.signal);
    if (request.signal.aborted) return cancelledResponse();
    return NextResponse.json(
      { foods },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (request.signal.aborted) return cancelledResponse();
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
