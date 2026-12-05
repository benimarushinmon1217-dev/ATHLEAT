import { z } from "zod";

const supabasePublicEnvSchema = z.object({
  url: z.string().url(),
  key: z
    .string()
    .min(1)
    .refine((value) => !isSupabaseSecretKey(value), {
      message: "A Supabase secret key cannot be used in a public variable.",
    }),
});

function isSupabaseSecretKey(value: string) {
  if (value.startsWith("sb_secret_")) {
    return true;
  }

  const payloadSegment = value.split(".")[1];
  if (!payloadSegment) {
    return false;
  }

  try {
    const base64 = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
    const payload: unknown = JSON.parse(
      atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")),
    );

    return (
      typeof payload === "object" &&
      payload !== null &&
      "role" in payload &&
      payload.role === "service_role"
    );
  } catch {
    return false;
  }
}

export type SupabasePublicEnv = z.infer<typeof supabasePublicEnvSchema>;

export type SupabaseEnvResult =
  | { configured: true; env: SupabasePublicEnv }
  | { configured: false; missing: string[]; error?: string };

export class SupabaseConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SupabaseConfigurationError";
  }
}

export function readSupabasePublicEnv(): SupabaseEnvResult {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const key = publishableKey || anonKey;
  const missing = [
    ...(url ? [] : ["NEXT_PUBLIC_SUPABASE_URL"]),
    ...(key
      ? []
      : [
          "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or legacy NEXT_PUBLIC_SUPABASE_ANON_KEY)",
        ]),
  ];

  if (missing.length > 0) {
    return { configured: false, missing };
  }

  const result = supabasePublicEnvSchema.safeParse({ url, key });
  if (!result.success) {
    return {
      configured: false,
      missing: [],
      error: result.error.issues.map((issue) => issue.message).join(" "),
    };
  }

  return { configured: true, env: result.data };
}

export function getSupabasePublicEnv(): SupabasePublicEnv {
  const result = readSupabasePublicEnv();
  if (!result.configured) {
    const details =
      result.error ??
      `Set ${result.missing.join(" and ")} in .env.local. See .env.example.`;
    throw new SupabaseConfigurationError(
      `Supabase is not configured. ${details}`,
    );
  }

  return result.env;
}

export function getUSDAFoodDataCentralApiKey() {
  const key = process.env.USDA_FDC_API_KEY?.trim();
  return key || null;
}
