import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  client: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
  revalidate: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: mocks.client,
}));

import {
  cancelAccountDeletion,
  requestAccountDeletion,
} from "./actions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const signedInClient = {
  auth: {
    getUser: vi.fn().mockResolvedValue({
      data: { user: { id: "synthetic-user" } },
      error: null,
    }),
  },
  rpc: vi.fn(),
};

function confirmation(value: string) {
  const formData = new FormData();
  formData.set("confirmation", value);
  return formData;
}

describe("account deletion actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    vi.stubEnv("ATHLEAT_ACCOUNT_PURGE_SCHEDULED", "");
    vi.stubEnv("ATHLEAT_ACCOUNT_PURGE_SECRET", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    signedInClient.rpc.mockReset();
    signedInClient.auth.getUser.mockResolvedValue({
      data: { user: { id: "synthetic-user" } },
      error: null,
    });
    vi.mocked(createSupabaseServerClient).mockResolvedValue(
      signedInClient as unknown as Awaited<
        ReturnType<typeof createSupabaseServerClient>
      >,
    );
  });

  it("requires exact typed confirmation before requesting deletion", async () => {
    await expect(requestAccountDeletion(confirmation("delete"))).rejects.toThrow(
      "redirect:/settings?account-deletion=confirmation",
    );
    expect(mocks.client).not.toHaveBeenCalled();
  });

  it("fails closed until the scheduled purge and both server credentials are configured", async () => {
    vi.stubEnv("ATHLEAT_ACCOUNT_PURGE_SECRET", "secret");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");

    await expect(requestAccountDeletion(confirmation("DELETE"))).rejects.toThrow(
      "redirect:/settings?account-deletion=unavailable",
    );
    expect(signedInClient.rpc).not.toHaveBeenCalled();
  });

  it("fails closed when the purge URL is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("ATHLEAT_ACCOUNT_PURGE_SCHEDULED", "true");
    vi.stubEnv("ATHLEAT_ACCOUNT_PURGE_SECRET", "secret");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");

    await expect(requestAccountDeletion(confirmation("DELETE"))).rejects.toThrow(
      "redirect:/settings?account-deletion=unavailable",
    );
    expect(signedInClient.rpc).not.toHaveBeenCalled();
  });

  it("keeps an overdue idempotent request out of the recovery state", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("ATHLEAT_ACCOUNT_PURGE_SCHEDULED", "true");
    vi.stubEnv("ATHLEAT_ACCOUNT_PURGE_SECRET", "secret");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");
    signedInClient.rpc.mockResolvedValue({
      data: [{
        requested_at: "2026-12-17T00:00:00.000Z",
        delete_after: "2026-12-24T00:00:00.000Z",
      }],
      error: null,
    });

    await expect(requestAccountDeletion(confirmation("DELETE"))).rejects.toThrow(
      "redirect:/settings?account-deletion=expired",
    );
  });

  it("reports an expired cancellation as closed", async () => {
    signedInClient.rpc.mockResolvedValue({ data: false, error: null });

    await expect(cancelAccountDeletion()).rejects.toThrow(
      "redirect:/settings?account-deletion=expired",
    );
  });
});
