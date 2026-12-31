import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AccountDeletionPanel } from "./panel";

describe("account deletion panel", () => {
  it("hides cancellation after the recovery deadline", () => {
    const html = renderToStaticMarkup(
      createElement(AccountDeletionPanel, {
        request: {
          requested_at: "2026-12-17T00:00:00.000Z",
          delete_after: "2026-12-24T00:00:00.000Z",
        },
        purgeConfigured: true,
        recoveryWindowOpen: false,
        notice: null,
      }),
    );

    expect(html).toContain("The seven-day recovery period ended");
    expect(html).not.toContain("Cancel deletion request");
  });

  it("discloses backup retention before a request is made", () => {
    const html = renderToStaticMarkup(
      createElement(AccountDeletionPanel, {
        request: null,
        purgeConfigured: false,
        recoveryWindowOpen: false,
        notice: null,
      }),
    );

    expect(html).toContain("Provider backups may retain copies");
    expect(html).not.toContain("Request account deletion");
  });

  it("ignores unknown and prototype-shaped notice query values", () => {
    for (const notice of ["constructor", "toString", "unknown"]) {
      expect(() =>
        renderToStaticMarkup(
          createElement(AccountDeletionPanel, {
            request: null,
            purgeConfigured: false,
            recoveryWindowOpen: false,
            notice,
          }),
        ),
      ).not.toThrow();
    }
  });

  it("uses neutral cancellation status when a request is no longer active", () => {
    const html = renderToStaticMarkup(
      createElement(AccountDeletionPanel, {
        request: null,
        purgeConfigured: false,
        recoveryWindowOpen: false,
        notice: "expired",
      }),
    );

    expect(html).toContain("The request may already be canceled");
  });

  it("announces account deletion failures as alerts and confirmations as status", () => {
    const failure = renderToStaticMarkup(
      createElement(AccountDeletionPanel, {
        request: null,
        purgeConfigured: false,
        recoveryWindowOpen: false,
        notice: "error",
      }),
    );
    const confirmation = renderToStaticMarkup(
      createElement(AccountDeletionPanel, {
        request: null,
        purgeConfigured: false,
        recoveryWindowOpen: false,
        notice: "requested",
      }),
    );

    expect(failure).toContain('role="alert"');
    expect(confirmation).toContain('role="status"');
  });

  it("announces an unavailable deletion status as an alert", () => {
    const html = renderToStaticMarkup(
      createElement(AccountDeletionPanel, {
        request: null,
        purgeConfigured: true,
        recoveryWindowOpen: false,
        notice: null,
        loadError: true,
      }),
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("Account deletion status is unavailable right now.");
    expect(html).toContain("Your account data has not been changed.");
  });

  it("announces that a deletion request is waiting for server purge configuration", () => {
    const html = renderToStaticMarkup(
      createElement(AccountDeletionPanel, {
        request: {
          requested_at: "2026-12-30T00:00:00.000Z",
          delete_after: "2027-01-06T00:00:00.000Z",
        },
        purgeConfigured: false,
        recoveryWindowOpen: true,
        notice: null,
      }),
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("Scheduled deletion is not configured on this server.");
    expect(html).toContain("The purge will wait until it is configured.");
  });
});
