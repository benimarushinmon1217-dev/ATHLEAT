import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/server", () => ({
  getAuthenticatedUser: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
}));
vi.mock("@/services/ai/intelligence", () => ({
  createIntelligenceReply: vi.fn(),
}));
vi.mock("@/services/ai/rate-limit", () => ({
  consumeAiQuota: vi.fn(async () => 0),
}));

import { POST } from "@/app/api/intelligence/route";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createIntelligenceReply } from "@/services/ai/intelligence";
import { consumeAiQuota } from "@/services/ai/rate-limit";
import { OpenAiServiceError } from "@/services/ai/openai";

describe("POST /api/intelligence", () => {
  afterEach(() => vi.unstubAllEnvs());

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("OPENAI_API_KEY", "test-server-key");
    vi.mocked(consumeAiQuota).mockResolvedValue(0);
    vi.mocked(createSupabaseServerClient).mockResolvedValue(
      { marker: "server-client" } as unknown as Awaited<
        ReturnType<typeof createSupabaseServerClient>
      >,
    );
    vi.mocked(createIntelligenceReply).mockResolvedValue({
      mode: "chat",
      data: {
        title: "Progress",
        summary: "Summary",
        observation: "Observation",
        interpretation: "Interpretation",
        recommendation: "Recommendation",
        limitations: [],
      },
    });
  });

  it("requires authentication before applying AI or context operations", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue(null);

    const response = await POST(
      new Request("http://localhost/api/intelligence", {
        method: "POST",
        body: JSON.stringify({
          mode: "chat",
          message: "How is my training?",
        }),
      }),
    );

    expect(response.status).toBe(401);
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(createIntelligenceReply).not.toHaveBeenCalled();
  });

  it("rejects malformed or oversized bodies without calling the provider", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "authenticated-user",
    } as Awaited<ReturnType<typeof getAuthenticatedUser>>);

    const malformed = await POST(
      new Request("http://localhost/api/intelligence", {
        method: "POST",
        body: JSON.stringify({
          mode: "chat",
          message: "hi",
          userId: "another-user",
        }),
      }),
    );
    expect(malformed.status).toBe(400);

    const oversized = await POST(
      new Request("http://localhost/api/intelligence", {
        method: "POST",
        headers: { "content-length": "16001" },
        body: "{}",
      }),
    );
    expect(oversized.status).toBe(413);
    expect(createIntelligenceReply).not.toHaveBeenCalled();
  });

  it("does not create a database client or consume quota when AI is not configured", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "authenticated-user",
    } as Awaited<ReturnType<typeof getAuthenticatedUser>>);

    const response = await POST(
      new Request("http://localhost/api/intelligence", {
        method: "POST",
        body: JSON.stringify({
          mode: "chat",
          message: "How has my training changed?",
        }),
      }),
    );

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: "AI features are not configured. Contact the application administrator.",
    });
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(consumeAiQuota).not.toHaveBeenCalled();
    expect(createIntelligenceReply).not.toHaveBeenCalled();
  });

  it("treats a whitespace-only provider key as unconfigured before context and quota work", async () => {
    vi.stubEnv("OPENAI_API_KEY", " \t ");
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "authenticated-user",
    } as Awaited<ReturnType<typeof getAuthenticatedUser>>);

    const response = await POST(
      new Request("http://localhost/api/intelligence", {
        method: "POST",
        body: JSON.stringify({
          mode: "chat",
          message: "How has my training changed?",
        }),
      }),
    );

    expect(response.status).toBe(503);
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(consumeAiQuota).not.toHaveBeenCalled();
    expect(createIntelligenceReply).not.toHaveBeenCalled();
  });

  it("uses the authenticated user id and returns private uncached responses", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "authenticated-user",
    } as Awaited<ReturnType<typeof getAuthenticatedUser>>);

    const controller = new AbortController();
    const request = new Request("http://localhost/api/intelligence", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        mode: "chat",
        message: "How has my training changed?",
      }),
      signal: controller.signal,
    });
    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(createIntelligenceReply).toHaveBeenCalledWith(
      { marker: "server-client" },
      "authenticated-user",
      {
        mode: "chat",
        message: "How has my training changed?",
        history: [],
      },
      request.signal,
    );
  });

  it("does not authenticate or consume quota after the request is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();

    const response = await POST(
      new Request("http://localhost/api/intelligence", {
        method: "POST",
        body: JSON.stringify({
          mode: "chat",
          message: "How has my training changed?",
        }),
        signal: controller.signal,
      }),
    );

    expect(response.status).toBe(499);
    expect(getAuthenticatedUser).not.toHaveBeenCalled();
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(consumeAiQuota).not.toHaveBeenCalled();
    expect(createIntelligenceReply).not.toHaveBeenCalled();
  });

  it("does not start context or provider work when the request aborts during quota", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "authenticated-user",
    } as Awaited<ReturnType<typeof getAuthenticatedUser>>);
    const controller = new AbortController();
    vi.mocked(consumeAiQuota).mockImplementationOnce(async () => {
      controller.abort();
      return 0;
    });

    const response = await POST(
      new Request("http://localhost/api/intelligence", {
        method: "POST",
        body: JSON.stringify({
          mode: "chat",
          message: "How has my training changed?",
        }),
        signal: controller.signal,
      }),
    );

    expect(response.status).toBe(499);
    expect(consumeAiQuota).toHaveBeenCalledTimes(1);
    expect(createIntelligenceReply).not.toHaveBeenCalled();
  });

  it("returns provider errors with safe status handling and no provider payload", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "authenticated-user",
    } as Awaited<ReturnType<typeof getAuthenticatedUser>>);
    vi.mocked(createIntelligenceReply).mockRejectedValue(
      new OpenAiServiceError(
        "The AI service is temporarily unavailable.",
        429,
      ),
    );

    const response = await POST(
      new Request("http://localhost/api/intelligence", {
        method: "POST",
        body: JSON.stringify({
          mode: "chat",
          message: "How has my training changed?",
        }),
      }),
    );
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({
      error: "The AI service is temporarily unavailable.",
    });
  });

  it("applies the per-user short-term request limit", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "authenticated-user",
    } as Awaited<ReturnType<typeof getAuthenticatedUser>>);
    vi.mocked(consumeAiQuota).mockResolvedValue(42);

    const response = await POST(
      new Request("http://localhost/api/intelligence", {
        method: "POST",
        body: JSON.stringify({
          mode: "chat",
          message: "How is my training?",
        }),
      }),
    );

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("42");
    expect(createIntelligenceReply).not.toHaveBeenCalled();
  });
});
