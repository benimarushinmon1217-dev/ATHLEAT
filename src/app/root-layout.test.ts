import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("root layout scroll behavior", () => {
  it("lets Next.js reset smooth scrolling during route transitions", () => {
    const source = readFileSync(join(process.cwd(), "src", "app", "layout.tsx"), "utf8");

    expect(source).toContain('data-scroll-behavior="smooth"');
  });

  it("registers the offline fallback worker through the root layout", () => {
    const source = readFileSync(join(process.cwd(), "src", "app", "layout.tsx"), "utf8");
    const registration = readFileSync(
      join(process.cwd(), "src", "components", "layout", "service-worker-registration.tsx"),
      "utf8",
    );

    expect(source).toContain("<ServiceWorkerRegistration />");
    expect(registration).toContain('navigator.serviceWorker.register("/service-worker.js")');
    expect(registration).toContain('process.env.NODE_ENV !== "production"');
  });
});
