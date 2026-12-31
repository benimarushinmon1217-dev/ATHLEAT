import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { GET } from "./route";

const exchangeCodeForSession = vi.fn();
const supabaseClient = {
  auth: { exchangeCodeForSession },
} as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>;

describe("GET auth callback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createSupabaseServerClient).mockResolvedValue(supabaseClient);
  });

  it.each([
    ["/nutrition?food=番茄", "/nutrition?food=%E7%95%AA%E8%8C%84"],
    ["/workouts/..//nutrition", "/.//nutrition"],
  ])("redirects successful exchanges from %s to the relative location %s", async (next, expected) => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    const response = await GET(
      new NextRequest(`http://localhost/auth/callback?code=valid&next=${encodeURIComponent(next)}`),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(expected);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(exchangeCodeForSession).toHaveBeenCalledWith("valid");
  });

  it("uses the callback error redirect when Supabase returns an error", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: new Error("exchange failed") });
    const response = await GET(new NextRequest("http://localhost/auth/callback?code=invalid"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("/login?error=callback");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("uses the callback error redirect when the exchange rejects", async () => {
    exchangeCodeForSession.mockRejectedValue(new Error("network unavailable"));
    const response = await GET(new NextRequest("http://localhost/auth/callback?code=valid"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("/login?error=callback");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("uses the callback error redirect when the server client fails to initialize", async () => {
    vi.mocked(createSupabaseServerClient).mockRejectedValueOnce(new Error("client unavailable"));
    const response = await GET(new NextRequest("http://localhost/auth/callback?code=valid"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("/login?error=callback");
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("does not initialize Supabase when the code is missing", async () => {
    const response = await GET(new NextRequest("http://localhost/auth/callback"));

    expect(response.headers.get("location")).toBe("/login?error=callback");
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
  });

  it("rejects an oversized authorization code before initializing Supabase", async () => {
    const search = new URLSearchParams({ code: "x".repeat(2049) });
    const response = await GET(
      new NextRequest(`http://localhost/auth/callback?${search.toString()}`),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("/login?error=callback");
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
  });
});
