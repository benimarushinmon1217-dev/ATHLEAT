import { NextResponse } from "next/server";

import { intelligenceRequestSchema } from "@/domain/intelligence/contracts";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { IntelligenceContextError } from "@/services/ai/intelligence-context";
import { createIntelligenceReply } from "@/services/ai/intelligence";
import { consumeAiQuota } from "@/services/ai/rate-limit";
import { OpenAiServiceError } from "@/services/ai/openai";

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

export async function POST(request: Request) {
  if (request.signal.aborted) return cancelledResponse();

  const user = await getAuthenticatedUser();
  if (request.signal.aborted) return cancelledResponse();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to use ATHLEAT Intelligence." },
      { status: 401 },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "The request is too large. Shorten your message and try again." },
      { status: 413 },
    );
  }

  const bodyResult = await readBoundedJson(request);
  if (request.signal.aborted) return cancelledResponse();
  if (bodyResult.tooLarge) {
    return NextResponse.json(
      { error: "The request is too large. Shorten your message and try again." },
      { status: 413 },
    );
  }
  if (bodyResult.invalid) {
    return NextResponse.json(
      { error: "Enter a valid request and try again." },
      { status: 400 },
    );
  }
  const parsed = intelligenceRequestSchema.safeParse(bodyResult.body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Check your message and try again." },
      { status: 400 },
    );
  }

  if (!process.env.OPENAI_API_KEY?.trim()) {
    return NextResponse.json(
      { error: "AI features are not configured. Contact the application administrator." },
      { status: 503 },
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    if (request.signal.aborted) return cancelledResponse();
    const retryAfter = await consumeAiQuota(supabase);
    if (request.signal.aborted) return cancelledResponse();
    if (retryAfter === null) {
      return NextResponse.json({ error: "AI usage limits are temporarily unavailable." }, { status: 503 });
    }
    if (retryAfter > 0) {
      return NextResponse.json(
        { error: "You’ve reached the short-term request limit. Try again later." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
      );
    }
    const reply = await createIntelligenceReply(
      supabase,
      user.id,
      parsed.data,
      request.signal,
    );
    return NextResponse.json(
      { reply },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (request.signal.aborted) return cancelledResponse();
    if (error instanceof OpenAiServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    if (error instanceof IntelligenceContextError) {
      console.error("[intelligence] Context query failed");
      return NextResponse.json(
        { error: "Your fitness data could not be loaded. Try again later." },
        { status: 503 },
      );
    }
    console.error("[intelligence] Request failed", error);
    return NextResponse.json(
      { error: "ATHLEAT Intelligence is temporarily unavailable." },
      { status: 502 },
    );
  }
}
