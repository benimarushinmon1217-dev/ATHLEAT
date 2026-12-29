import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({ rpc })),
}));

import { createClient } from "@supabase/supabase-js";
import { POST } from "./route";

describe("account deletion cron route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "server-only-key");
    vi.stubEnv("ATHLEAT_ACCOUNT_PURGE_SECRET", "cron-secret");
    vi.stubEnv("ATHLEAT_ACCOUNT_PURGE_SCHEDULED", "true");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects requests without the cron bearer token", async () => {
    const response = await POST(new Request("http://localhost/api/cron/account-deletions", { method: "POST" }));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized." });
    expect(createClient).not.toHaveBeenCalled();
  });

  it("fails closed when server purge credentials are missing", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const response = await POST(new Request("http://localhost/api/cron/account-deletions", {
      method: "POST",
      headers: { authorization: "Bearer cron-secret" },
    }));

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Account cleanup is unavailable." });
    expect(createClient).not.toHaveBeenCalled();
  });

  it("fails closed until the operator confirms a scheduler is configured", async () => {
    vi.stubEnv("ATHLEAT_ACCOUNT_PURGE_SCHEDULED", "false");
    const response = await POST(new Request("http://localhost/api/cron/account-deletions", {
      method: "POST",
      headers: { authorization: "Bearer cron-secret" },
    }));

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Account cleanup is unavailable." });
    expect(createClient).not.toHaveBeenCalled();
  });

  it("runs the due-account RPC and returns only the count", async () => {
    rpc.mockResolvedValue({ data: 2, error: null });
    const response = await POST(new Request("http://localhost/api/cron/account-deletions", {
      method: "POST",
      headers: { authorization: "Bearer cron-secret" },
    }));

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ deletedCount: 2 });
    expect(createClient).toHaveBeenCalledWith(
      "https://project.supabase.co",
      "server-only-key",
      expect.any(Object),
    );
    expect(rpc).toHaveBeenCalledWith("purge_due_account_deletions");
  });

  it("trims environment values before contacting Supabase", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", " https://project.supabase.co ");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", " server-only-key ");
    vi.stubEnv("ATHLEAT_ACCOUNT_PURGE_SECRET", " cron-secret ");
    rpc.mockResolvedValue({ data: 0, error: null });

    const response = await POST(new Request("http://localhost/api/cron/account-deletions", {
      method: "POST",
      headers: { authorization: "Bearer cron-secret" },
    }));

    expect(response.status).toBe(200);
    expect(createClient).toHaveBeenCalledWith(
      "https://project.supabase.co",
      "server-only-key",
      expect.any(Object),
    );
  });

  it("hides database errors and transport details", async () => {
    rpc.mockRejectedValue(new Error("sensitive database detail"));
    const response = await POST(new Request("http://localhost/api/cron/account-deletions", {
      method: "POST",
      headers: { authorization: "Bearer cron-secret" },
    }));
    const body = await response.text();

    expect(response.status).toBe(503);
    expect(body).toBe(JSON.stringify({ error: "Account cleanup is unavailable." }));
    expect(body).not.toContain("sensitive database detail");
  });

  it("hides returned RPC errors", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "sensitive RPC detail" } });
    const response = await POST(new Request("http://localhost/api/cron/account-deletions", {
      method: "POST",
      headers: { authorization: "Bearer cron-secret" },
    }));
    const body = await response.text();

    expect(response.status).toBe(503);
    expect(body).toBe(JSON.stringify({ error: "Account cleanup is unavailable." }));
    expect(body).not.toContain("sensitive RPC detail");
  });
});
