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

function callbackLocation(response: Response) {
  return new URL(response.headers.get("location") ?? "http://localhost");
}

describe("GET auth callback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createSupabaseServerClient).mockResolvedValue(supabaseClient);
  });

  it("redirects successful exchanges to a safe requested route", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    const response = await GET(
      new NextRequest("http://localhost/auth/callback?code=valid&next=%2Fnutrition"),
    );

    expect(response.status).toBe(307);
    expect(callbackLocation(response).pathname).toBe("/nutrition");
    expect(exchangeCodeForSession).toHaveBeenCalledWith("valid");
  });

  it("uses the callback error redirect when Supabase returns an error", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: new Error("exchange failed") });
    const response = await GET(new NextRequest("http://localhost/auth/callback?code=invalid"));

    expect(response.status).toBe(307);
    expect(callbackLocation(response).pathname).toBe("/login");
    expect(callbackLocation(response).searchParams.get("error")).toBe("callback");
  });

  it("uses the callback error redirect when the exchange rejects", async () => {
    exchangeCodeForSession.mockRejectedValue(new Error("network unavailable"));
    const response = await GET(new NextRequest("http://localhost/auth/callback?code=valid"));

    expect(response.status).toBe(307);
    expect(callbackLocation(response).searchParams.get("error")).toBe("callback");
  });

  it("uses the callback error redirect when the server client fails to initialize", async () => {
    vi.mocked(createSupabaseServerClient).mockRejectedValueOnce(new Error("client unavailable"));
    const response = await GET(new NextRequest("http://localhost/auth/callback?code=valid"));

    expect(response.status).toBe(307);
    expect(callbackLocation(response).searchParams.get("error")).toBe("callback");
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("does not initialize Supabase when the code is missing", async () => {
    const response = await GET(new NextRequest("http://localhost/auth/callback"));

    expect(callbackLocation(response).searchParams.get("error")).toBe("callback");
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
  });
});
