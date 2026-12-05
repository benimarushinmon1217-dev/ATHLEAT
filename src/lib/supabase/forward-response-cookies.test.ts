import { describe, expect, it } from "vitest";
import { NextResponse } from "next/server";

import { forwardSupabaseResponseCookies } from "@/lib/supabase/forward-response-cookies";

describe("forwardSupabaseResponseCookies", () => {
  it("copies refreshed auth cookies and cache-control headers to redirects", () => {
    const refreshedResponse = NextResponse.next();
    refreshedResponse.cookies.set({
      name: "sb-project-auth-token",
      value: "refreshed-session",
      httpOnly: true,
      path: "/",
      sameSite: "lax",
    });
    refreshedResponse.headers.set("cache-control", "private, no-store");
    refreshedResponse.headers.set("expires", "0");
    refreshedResponse.headers.set("pragma", "no-cache");

    const redirectResponse = NextResponse.redirect(
      new URL("https://athleat.example/login"),
    );
    const result = forwardSupabaseResponseCookies(
      refreshedResponse,
      redirectResponse,
    );

    expect(result.cookies.get("sb-project-auth-token")?.value).toBe(
      "refreshed-session",
    );
    expect(result.headers.get("cache-control")).toBe("private, no-store");
    expect(result.headers.get("expires")).toBe("0");
    expect(result.headers.get("pragma")).toBe("no-cache");
  });
});
