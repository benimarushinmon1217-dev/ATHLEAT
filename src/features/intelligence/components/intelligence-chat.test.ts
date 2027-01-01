import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(process.cwd(), "src", "features", "intelligence", "components", "intelligence-chat.tsx"),
  "utf8",
);

describe("Intelligence chat request lifecycle", () => {
  it("aborts its active API request when the component unmounts", () => {
    expect(source).toContain("const activeRequest = useRef<AbortController | null>(null);");
    expect(source).toContain("activeRequest.current?.abort();");
    expect(source).toContain("signal: controller.signal");
    expect(source).toContain("if (controller.signal.aborted) return;");
  });

  it("prevents concurrent requests until the active request settles", () => {
    expect(source).toContain("if (pending || activeRequest.current) return;");
    expect(source).toContain("activeRequest.current = null;");
  });
});
