import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(
  new URL("../../../.github/workflows/ci.yml", import.meta.url),
  "utf8",
);

describe("release CI workflow contract", () => {
  it("runs release verification on pull requests, main pushes, and manual dispatch", () => {
    expect(workflow).toMatch(
      /on:\s+pull_request:\s+push:\s+branches: \[main\]\s+workflow_dispatch:/,
    );
    expect(workflow).toContain("- run: npm run verify:release");
  });

  it("uses read-only repository permissions and does not persist checkout credentials", () => {
    expect(workflow).toMatch(/^permissions:\s+contents: read\s*$/m);
    expect(workflow).toContain("persist-credentials: false");
    expect(workflow).not.toMatch(/\b(?:write-all|contents:\s*write)\b/i);
  });

  it("uses loopback placeholders and contains no GitHub secret references", () => {
    expect(workflow).toContain("NEXT_PUBLIC_SUPABASE_URL: http://127.0.0.1:54321");
    expect(workflow).toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY: athleat-ci-placeholder-key");
    expect(workflow).not.toMatch(/\bsecrets\./i);
    expect(workflow).not.toContain("supabase.co");
  });
});
