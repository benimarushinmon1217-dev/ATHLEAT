import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AuthenticatedPageBoundary } from "./authenticated-page-boundary";

describe("authenticated page boundary", () => {
  it("renders the app fallback while request-time content suspends", () => {
    function PendingContent(): never {
      throw new Promise<never>(() => {});
    }

    const html = renderToString(
      createElement(
        AuthenticatedPageBoundary,
        null,
        createElement(PendingContent),
      ),
    );

    expect(html).toContain("Loading your ATHLEAT page");
    expect(html).toContain('aria-busy="true"');
  });
});
