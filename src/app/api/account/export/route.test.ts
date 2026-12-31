import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/server", () => ({ getAuthenticatedUser: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/features/account/data-export", async (original) => ({
  ...await original<typeof import("@/features/account/data-export")>(),
  loadAccountExport: vi.fn(),
}));

import { ExportLimitError, loadAccountExport } from "@/features/account/data-export";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { GET } from "./route";

describe("GET account export", () => {
  const supabaseClient = {} as Awaited<ReturnType<typeof createSupabaseServerClient>>;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createSupabaseServerClient).mockResolvedValue(supabaseClient);
  });

  it("does not authenticate or export an already cancelled request", async () => {
    const controller = new AbortController();
    controller.abort();

    const response = await GET(new Request(
      "http://localhost/api/account/export?kind=account",
      { signal: controller.signal },
    ));

    expect(response.status).toBe(499);
    expect(response.body).toBeNull();
    expect(getAuthenticatedUser).not.toHaveBeenCalled();
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(loadAccountExport).not.toHaveBeenCalled();
  });

  it("does not query for an unauthenticated request", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue(null);
    const response = await GET(new Request("http://localhost/api/account/export?kind=account"));
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.has("content-disposition")).toBe(false);
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(loadAccountExport).not.toHaveBeenCalled();
  });

  it("uses the verified account and sends a private download", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({ id: "owner", email: "owner@example.test" } as Awaited<ReturnType<typeof getAuthenticatedUser>>);
    vi.mocked(loadAccountExport).mockResolvedValue({ profiles: [{ id: "owner" }] });
    const response = await GET(new Request("http://localhost/api/account/export?kind=account&userId=other"));
    expect(loadAccountExport).toHaveBeenCalledWith(
      supabaseClient,
      "owner",
      "account",
      undefined,
      expect.any(AbortSignal),
    );
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="athleat-account.json"');
    expect(await response.json()).toEqual({
      version: 1,
      data: {
        profiles: [{ id: "owner" }],
        auth_user: { id: "owner", email: "owner@example.test" },
      },
    });
  });

  it("returns an empty cancellation response when export data loading is aborted", async () => {
    const controller = new AbortController();
    vi.mocked(getAuthenticatedUser).mockResolvedValue({ id: "owner" } as Awaited<ReturnType<typeof getAuthenticatedUser>>);
    vi.mocked(loadAccountExport).mockImplementationOnce(async (_client, _userId, _kind, _dates, signal) => {
      controller.abort();
      throw signal?.reason ?? new Error("aborted");
    });

    const response = await GET(new Request(
      "http://localhost/api/account/export?kind=account",
      { signal: controller.signal },
    ));

    expect(response.status).toBe(499);
    expect(response.body).toBeNull();
  });

  it("keeps service failure details out of the response", async () => {
    vi.mocked(getAuthenticatedUser).mockRejectedValue(new Error("internal connection information"));
    const response = await GET(new Request("http://localhost/api/account/export?kind=account"));
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.text()).not.toContain("internal connection");
    expect(loadAccountExport).not.toHaveBeenCalled();
  });

  it("rejects over-limit exports before sending an attachment", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({ id: "owner" } as Awaited<ReturnType<typeof getAuthenticatedUser>>);
    vi.mocked(loadAccountExport).mockRejectedValueOnce(new ExportLimitError());
    const response = await GET(new Request("http://localhost/api/account/export?kind=nutrition"));
    expect(response.status).toBe(413);
    expect(response.headers.has("content-disposition")).toBe(false);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining("narrow the date range") });
  });

  it("validates date ranges and sends only the authenticated user's requested range", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({ id: "owner" } as Awaited<ReturnType<typeof getAuthenticatedUser>>);
    const invalid = await GET(new Request("http://localhost/api/account/export?kind=nutrition&from=2026-12-05"));
    expect(invalid.status).toBe(400);
    expect(loadAccountExport).not.toHaveBeenCalled();
    vi.mocked(loadAccountExport).mockResolvedValue({ food_logs: [] });
    const response = await GET(new Request("http://localhost/api/account/export?kind=nutrition&from=2026-12-05&to=2026-12-05&userId=other"));
    expect(loadAccountExport).toHaveBeenCalledWith(
      supabaseClient,
      "owner",
      "nutrition",
      { from: "2026-12-05", to: "2026-12-05" },
      expect.any(AbortSignal),
    );
    expect(response.headers.get("content-disposition")).toContain("2026-12-05-to-2026-12-05");
    expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("rejects ambiguous kinds and explicit blank dates before constructing a data client", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({ id: "owner" } as Awaited<ReturnType<typeof getAuthenticatedUser>>);
    for (const query of ["kind=account&kind=nutrition", "kind=weight&from=&to="]) {
      const response = await GET(new Request(`http://localhost/api/account/export?${query}`));
      expect(response.status).toBe(400);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(response.headers.has("content-disposition")).toBe(false);
    }
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(loadAccountExport).not.toHaveBeenCalled();
  });

  it("checks the serialized size before creating an attachment", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({ id: "owner" } as Awaited<ReturnType<typeof getAuthenticatedUser>>);
    vi.mocked(loadAccountExport).mockResolvedValue({
      food_logs: [{ food_name_snapshot: '"'.repeat(9 * 1024 * 1024) }],
    });
    const response = await GET(new Request("http://localhost/api/account/export?kind=nutrition"));
    expect(response.status).toBe(413);
    expect(response.headers.has("content-disposition")).toBe(false);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  }, 30_000);
});
