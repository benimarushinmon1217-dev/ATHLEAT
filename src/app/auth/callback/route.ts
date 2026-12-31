import type { NextRequest } from "next/server";

import { getSafeNextPath } from "@/lib/auth/route-policy";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const MAX_AUTH_CODE_LENGTH = 2048;

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const nextPath = getSafeNextPath(requestUrl.searchParams.get("next")) ?? "/";
  const redirect = (path: string) => {
    const target = new URL(path, requestUrl);
    const location = target.href.slice(target.origin.length);
    // Keep the browser's origin even when Next.js normalizes the request host.
    return new Response(null, {
      status: 307,
      headers: {
        Location: location.startsWith("//") ? `/.${location}` : location,
        "Cache-Control": "private, no-store",
      },
    });
  };
  const callbackError = () => redirect("/login?error=callback");

  if (!code || code.length > MAX_AUTH_CODE_LENGTH) {
    return callbackError();
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) return callbackError();

    return redirect(nextPath);
  } catch {
    return callbackError();
  }
}
