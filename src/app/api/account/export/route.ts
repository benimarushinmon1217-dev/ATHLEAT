import { NextResponse } from "next/server";
import { ExportLimitError, isExportKind, loadAccountExport, parseExportDates, serializeExport } from "@/features/account/data-export";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

const cancelledResponse = () => new Response(null, { status: 499 });

export async function GET(request: Request) {
  if (request.signal.aborted) return cancelledResponse();

  try {
    const user = await getAuthenticatedUser();
    if (request.signal.aborted) return cancelledResponse();
    if (!user) return NextResponse.json({ error: "Sign in to download your data." }, { status: 401, headers: privateHeaders });

    const params = new URL(request.url).searchParams;
    const kind = params.get("kind");
    if (params.getAll("kind").length !== 1 || !isExportKind(kind)) {
      return NextResponse.json({ error: "Choose a supported export." }, { status: 400, headers: privateHeaders });
    }
    const dates = parseExportDates(params, kind);
    if (dates === null) return NextResponse.json({ error: "Choose a valid start and end date for a history CSV." }, { status: 400, headers: privateHeaders });

    const client = await createSupabaseServerClient();
    if (request.signal.aborted) return cancelledResponse();
    const data = await loadAccountExport(client, user.id, kind, dates, request.signal);
    if (request.signal.aborted) return cancelledResponse();
    const json = kind === "account";
    const exportData = json
      ? { ...data, auth_user: { id: user.id, email: user.email ?? null } }
      : data;
    return new Response(serializeExport(kind, exportData), {
      headers: {
        ...privateHeaders,
        "Content-Type": json ? "application/json; charset=utf-8" : "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="athleat-${kind}${dates ? `-${dates.from}-to-${dates.to}` : ""}.${json ? "json" : "csv"}"`,
      },
    });
  } catch (error) {
    if (request.signal.aborted) return cancelledResponse();
    const limited = error instanceof ExportLimitError;
    return NextResponse.json(
      { error: limited ? "This export exceeds 10,000 records or 16 MiB. Choose a history CSV and narrow the date range." : "The export could not be prepared. Try again later." },
      { status: limited ? 413 : 503, headers: privateHeaders },
    );
  }
}
