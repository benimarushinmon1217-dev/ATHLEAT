import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

type QuotaClient = Pick<Awaited<ReturnType<typeof createSupabaseServerClient>>, "rpc">;

export async function consumeAiQuota(client?: QuotaClient): Promise<number | null> {
  try {
    const supabase = client ?? await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("consume_ai_quota");

    if (!error && typeof data === "number" && Number.isSafeInteger(data) && data >= 0) {
      return data;
    }
  } catch {
    // Enforce the quota even when the database is unavailable.
  }

  return null;
}
