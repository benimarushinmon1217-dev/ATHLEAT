import "server-only";

import { z } from "zod";

const MAX_COMPLETION_TOKENS = 4096;

export type OpenAiMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export class OpenAiServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "OpenAiServiceError";
  }
}

export async function requestOpenAiStructured({
  name,
  schema,
  messages,
  temperature = 0.2,
  signal,
}: {
  name: string;
  schema: Record<string, unknown>;
  messages: OpenAiMessage[];
  temperature?: number;
  signal?: AbortSignal;
}): Promise<unknown> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new OpenAiServiceError(
      "AI features are not configured. Contact the application administrator.",
      503,
    );
  }

  const timeout = AbortSignal.timeout(30_000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: requestSignal,
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
        max_completion_tokens: MAX_COMPLETION_TOKENS,
        temperature,
        response_format: {
          type: "json_schema",
          json_schema: {
            name,
            strict: true,
            schema,
          },
        },
        messages,
      }),
    });
  } catch (error) {
    if (signal?.aborted) throw signal.reason ?? error;
    throw new OpenAiServiceError(
      "The AI service could not be reached. Try again shortly.",
      502,
    );
  }

  if (!response.ok) {
    throw new OpenAiServiceError(
      response.status === 401 || response.status === 403
        ? "The AI provider rejected its server configuration."
        : "The AI service is temporarily unavailable. Try again shortly.",
      response.status === 429 ? 429 : 502,
    );
  }

  let result: unknown;
  try {
    result = await response.json();
  } catch (error) {
    if (signal?.aborted) throw signal.reason ?? error;
    throw new OpenAiServiceError(
      "The AI provider returned an invalid response.",
      502,
    );
  }

  const parsedResult = z
    .object({
      choices: z.array(
        z.object({
          message: z.object({ content: z.string().nullable() }),
        }),
      ),
    })
    .safeParse(result);
  const content = parsedResult.success
    ? parsedResult.data.choices[0]?.message.content
    : null;
  if (!content) {
    throw new OpenAiServiceError(
      "The AI provider returned an incomplete response.",
      502,
    );
  }

  try {
    return JSON.parse(content) as unknown;
  } catch {
    throw new OpenAiServiceError(
      "The AI provider returned invalid structured data.",
      502,
    );
  }
}
