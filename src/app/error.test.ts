import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import ErrorBoundary from "./error";

describe("root route error boundary", () => {
  it("shows a safe retry state without rendering server error details", () => {
    const html = renderToStaticMarkup(
      createElement(ErrorBoundary, {
        error: new Error("private Supabase connection details"),
        retry: () => {},
      }),
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("ATHLEAT couldn’t load this page");
    expect(html).toContain("We hit a problem while loading this page.");
    expect(html).toContain("confirm it appears before submitting again.");
    expect(html).toContain("Try again");
    expect(html).not.toContain("private Supabase connection details");
  });
});
