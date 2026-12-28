import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { getSafeNextPath } from "@/lib/auth/route-policy";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const nextPath = getSafeNextPath(requestUrl.searchParams.get("next")) ?? "/";
  const callbackError = () =>
    NextResponse.redirect(new URL("/login?error=callback", request.url));

  if (!code) {
    return callbackError();
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) return callbackError();

    return NextResponse.redirect(new URL(nextPath, request.url));
  } catch {
    return callbackError();
  }
}
