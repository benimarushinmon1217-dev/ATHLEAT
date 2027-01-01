import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  OpenAiServiceError,
  requestOpenAiStructured,
} from "@/services/ai/openai";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("shared server-side OpenAI structured client", () => {
  it("fails safely when the server key is not configured", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    await expect(
      requestOpenAiStructured({
        name: "test",
        schema: { type: "object" },
        messages: [{ role: "user", content: "hello" }],
      }),
    ).rejects.toMatchObject({ status: 503 });
  });

  it("treats whitespace-only server keys as unconfigured without calling the provider", async () => {
    vi.stubEnv("OPENAI_API_KEY", " \t ");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      requestOpenAiStructured({
        name: "test",
        schema: { type: "object" },
        messages: [{ role: "user", content: "hello" }],
      }),
    ).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses the configured server model and parses structured responses", async () => {
    vi.stubEnv("OPENAI_API_KEY", "server-test-key");
    vi.stubEnv("OPENAI_MODEL", "test-model");
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const requestBody = JSON.parse(String(init?.body)) as {
        model: string;
        max_completion_tokens: number;
      };
      expect(requestBody.model).toBe("test-model");
      expect(requestBody.max_completion_tokens).toBe(4096);
      expect(new Headers(init?.headers).get("Authorization")).toBe(
        "Bearer server-test-key",
      );
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ answer: "ok" }) } }],
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      requestOpenAiStructured({
        name: "test",
        schema: { type: "object" },
        messages: [{ role: "user", content: "hello" }],
      }),
    ).resolves.toEqual({ answer: "ok" });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("normalizes throttling, provider failures, and malformed JSON", async () => {
    vi.stubEnv("OPENAI_API_KEY", "server-test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("busy", { status: 429 })),
    );
    await expect(
      requestOpenAiStructured({
        name: "test",
        schema: { type: "object" },
        messages: [{ role: "user", content: "hello" }],
      }),
    ).rejects.toMatchObject({ name: "OpenAiServiceError", status: 429 });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: "not JSON" } }] }),
          { status: 200 },
        ),
      ),
    );
    await expect(
      requestOpenAiStructured({
        name: "test",
        schema: { type: "object" },
        messages: [{ role: "user", content: "hello" }],
      }),
    ).rejects.toBeInstanceOf(OpenAiServiceError);
  });

  it("normalizes timeout and network failures without exposing provider details", async () => {
    vi.stubEnv("OPENAI_API_KEY", "server-test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("private provider connection details");
      }),
    );

    await expect(
      requestOpenAiStructured({
        name: "test",
        schema: { type: "object" },
        messages: [{ role: "user", content: "hello" }],
      }),
    ).rejects.toMatchObject({
      name: "OpenAiServiceError",
      status: 502,
      message: "The AI service could not be reached. Try again shortly.",
    });
  });
});
