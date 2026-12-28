import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AppLoading } from "@/components/layout/app-loading";

describe("authenticated route loading UI", () => {
  it("announces pending content and renders theme-aware placeholders", () => {
    const html = renderToStaticMarkup(createElement(AppLoading));

    expect(html).toContain("Loading your ATHLEAT page");
    expect(html).toContain('aria-busy="true"');
    expect(html.match(/animate-pulse/g)).toHaveLength(3);
  });
});
