import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import type { Database } from "@/types/database";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

function hasValidBearer(request: Request, secret: string) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return false;

  const supplied = Buffer.from(authorization.slice("Bearer ".length));
  const expected = Buffer.from(secret);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const cronSecret = process.env.ATHLEAT_ACCOUNT_PURGE_SECRET;
  const scheduled = process.env.ATHLEAT_ACCOUNT_PURGE_SCHEDULED === "true";
  if (!url || !serviceKey || !cronSecret || !scheduled) {
    return NextResponse.json(
      { error: "Account cleanup is unavailable." },
      { status: 503, headers: privateHeaders },
    );
  }

  if (!hasValidBearer(request, cronSecret)) {
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401, headers: privateHeaders },
    );
  }

  try {
    const supabase = createClient<Database>(url, serviceKey, {
      auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    });
    const { data, error } = await supabase.rpc("purge_due_account_deletions");
    if (error || typeof data !== "number" || !Number.isInteger(data) || data < 0) {
      return NextResponse.json(
        { error: "Account cleanup is unavailable." },
        { status: 503, headers: privateHeaders },
      );
    }

    return NextResponse.json({ deletedCount: data }, { headers: privateHeaders });
  } catch {
    return NextResponse.json(
      { error: "Account cleanup is unavailable." },
      { status: 503, headers: privateHeaders },
    );
  }
}
