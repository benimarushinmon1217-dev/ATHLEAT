import { createServerClient } from "@supabase/ssr";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { getAuthRedirect, isPublicAppAsset } from "@/lib/auth/route-policy";
import { readSupabasePublicEnv } from "@/lib/env";
import { forwardSupabaseResponseCookies } from "@/lib/supabase/forward-response-cookies";
import type { Database } from "@/types/database";

export async function updateSession(request: NextRequest) {
  if (isPublicAppAsset(request.nextUrl.pathname)) {
    return NextResponse.next({ request });
  }

  const envResult = readSupabasePublicEnv();
  if (!envResult.configured) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });
  const supabase = createServerClient<Database>(
    envResult.env.url,
    envResult.env.key,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }

          supabaseResponse = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            supabaseResponse.cookies.set(name, value, options);
          }
          for (const [name, value] of Object.entries(headers)) {
            supabaseResponse.headers.set(name, value);
          }
        },
      },
    },
  );

  const { data, error } = await supabase.auth.getClaims();
  if (error && error.name !== "AuthSessionMissingError") {
    throw error;
  }

  const redirectPath = getAuthRedirect(
    request.nextUrl.pathname,
    request.nextUrl.search,
    Boolean(data?.claims?.sub),
  );
  if (!redirectPath) {
    return supabaseResponse;
  }

  return forwardSupabaseResponseCookies(
    supabaseResponse,
    NextResponse.redirect(new URL(redirectPath, request.url)),
  );
}
