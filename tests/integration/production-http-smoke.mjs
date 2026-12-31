import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";

const startedAt = performance.now();
const startupTimeoutMs = 20_000;
const routeTimeoutMs = 15_000;
const server = spawn(process.execPath, [
  "node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "0",
], {
  env: {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_athleat_smoke_fixture",
    ATHLEAT_ACCOUNT_PURGE_SCHEDULED: "true",
    ATHLEAT_ACCOUNT_PURGE_SECRET: "athleat-smoke-cron-secret",
    SUPABASE_SERVICE_ROLE_KEY: "athleat-smoke-service-role-fixture",
  },
  stdio: ["ignore", "pipe", "inherit"],
});

try {
  const origin = await new Promise((resolve, reject) => {
    let output = "";
    const deadline = setTimeout(() => reject(new Error(`Next.js did not report ready within ${startupTimeoutMs} ms`)), startupTimeoutMs);
    server.once("error", (error) => {
      clearTimeout(deadline);
      reject(error);
    });
    server.once("exit", (code) => {
      clearTimeout(deadline);
      reject(new Error(`Next.js exited during startup (${code})`));
    });
    server.stdout.on("data", (chunk) => {
      output += chunk.toString();
      const address = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (address && output.includes("Ready")) {
        clearTimeout(deadline);
        resolve(address);
      }
    });
  });
  console.log(`Next.js reported ready in ${Math.round(performance.now() - startedAt)} ms`);

  const jsonPost = { method: "POST", body: "{}", headers: { "Content-Type": "application/json" } };
  const checks = [
    ["/login", 200, /(?=[\s\S]*manifest\.webmanifest)(?=[\s\S]*favicon\.ico)(?=[\s\S]*athleat-icon-192\.png\?v=2)/],
    ["/forgot-password", 200, /Send reset link/],
    ["/reset-password", 307],
    ["/auth/callback?next=%2Freset-password", 307],
    ["/login?error=callback", 200, /Request a new one and try again\./],
    ["/nutrition", 307],
    ["/workouts", 307],
    ["/progress", 307],
    ["/calendar", 307],
    ["/settings/profile?section=targets", 307],
    ["/api/account/export?kind=account", 401],
    ["/api/account/export?kind=nutrition&from=2026-12-05&to=2026-12-05", 401],
    ["/api/cron/account-deletions", 405, undefined, {
      headers: { Authorization: "Bearer athleat-smoke-cron-secret" },
    }],
    ["/api/cron/account-deletions", 401, /"error":"Unauthorized\."/, {
      method: "POST", headers: { Authorization: "Bearer athleat-smoke-wrong-token" },
    }],
    ["/api/nutrition/barcode?code=3017620422003", 401, /"error"/],
    ["/api/nutrition/foods/open_food_facts/3017620422003", 401, /"error":"Sign in to view food details\."/],
    ["/api/nutrition/search?q=rice", 401, /"error"/],
    ["/api/nutrition/interpret", 401, /"error"/, jsonPost],
    ["/api/intelligence", 401, /"error"/, jsonPost],
    ["/manifest.webmanifest", 200, /"display":"standalone"/],
    ["/offline.html", 200, /You’re offline/],
    ["/service-worker.js", 200, /event\.request\.mode !== "navigate"/],
    ["/favicon.ico", 200],
    ["/athleat-icon-192.png", 200],
    ["/athleat-icon-512.png", 200],
  ];

  for (const [route, status, pattern, options] of checks) {
    const path = route.split("?")[0];
    const requestStartedAt = performance.now();
    try {
      const response = await fetch(new URL(route, origin), {
        ...options,
        redirect: "manual",
        signal: AbortSignal.timeout(routeTimeoutMs),
      });
      assert.equal(response.status, status);
      assert.equal(response.headers.get("x-content-type-options"), "nosniff");
      assert.equal(response.headers.get("x-frame-options"), "DENY");
      assert.equal(response.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
      if (path === "/auth/callback") {
        assert.equal(response.headers.get("cache-control"), "private, no-store");
      }
      if (path.startsWith("/api/")) {
        assert.equal(response.headers.get("cache-control"), "private, no-store");
      }
      if (status === 307) {
        const location = new URL(response.headers.get("location") ?? "", origin);
        assert.equal(location.origin, origin);
        assert.equal(location.pathname, "/login");
        if (path === "/auth/callback") assert.equal(location.search, "?error=callback");
        else assert.equal(location.searchParams.get("next"), route);
      }
      if (path === "/favicon.ico") {
        assert.deepEqual(
          Buffer.from(await response.arrayBuffer()),
          readFileSync(new URL("../../src/app/favicon.ico", import.meta.url)),
        );
      } else if (path === "/api/account/export") {
        assert.equal(response.headers.get("cache-control"), "private, no-store");
        assert.equal(response.headers.get("x-content-type-options"), "nosniff");
        assert.equal(response.headers.has("content-disposition"), false);
        assert.deepEqual(await response.json(), { error: "Sign in to download your data." });
      } else if (pattern) assert.match(await response.text(), pattern);
      else await response.body?.cancel();
      console.log(`PASS ${options?.method ?? "GET"} ${route} ${response.status} (${Math.round(performance.now() - requestStartedAt)} ms)`);
    } catch (error) {
      if (error.code === "ERR_ASSERTION") {
        throw new Error(`Smoke assertion failed for ${route} (expected HTTP ${status})`, { cause: error });
      }
      throw new Error(`Smoke request failed for ${path} after ${Math.round(performance.now() - requestStartedAt)} ms (${error.cause?.code ?? error.name})`);
    }
  }
} finally {
  if (server.exitCode === null && server.signalCode === null) {
    const stopped = once(server, "exit");
    server.kill();
    await stopped;
  }
}
