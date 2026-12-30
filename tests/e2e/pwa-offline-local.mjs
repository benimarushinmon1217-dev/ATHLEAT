import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const toolRoot = process.env.ATHLEAT_PLAYWRIGHT_ROOT;
if (!toolRoot) throw new Error("Set ATHLEAT_PLAYWRIGHT_ROOT to the installed Playwright package root.");
const { chromium } = createRequire(resolve(toolRoot, "package.json"))("playwright");
const server = spawn(process.execPath, [
  "node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "0",
], {
  env: {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_athleat_pwa_e2e",
  },
  stdio: ["ignore", "pipe", "inherit"],
});

let browser;
try {
  const origin = await new Promise((resolveOrigin, reject) => {
    let output = "";
    const deadline = setTimeout(() => reject(new Error("Next.js did not start in time.")), 20_000);
    server.once("error", (error) => {
      clearTimeout(deadline);
      reject(error);
    });
    server.once("exit", (code) => {
      clearTimeout(deadline);
      reject(new Error(`Next.js exited during startup (${code}).`));
    });
    server.stdout.on("data", (chunk) => {
      output += chunk.toString();
      const address = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (address && output.includes("Ready")) {
        clearTimeout(deadline);
        resolveOrigin(address);
      }
    });
  });

  browser = await chromium.launch({
    ...(process.env.ATHLEAT_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.ATHLEAT_CHROMIUM_EXECUTABLE }
      : {}),
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  const login = await page.goto(new URL("/login", origin).href);
  assert.equal(login?.status(), 200, "The public login page did not load.");

  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const cachedPaths = await page.evaluate(async () => {
    const cache = await caches.open("athleat-offline");
    return (await cache.keys()).map((request) => new URL(request.url).pathname);
  });
  assert.deepEqual(cachedPaths, ["/offline.html"], "The worker cached something beyond its static fallback.");

  await context.setOffline(true);
  const offline = await page.goto(new URL("/nutrition", origin).href, {
    waitUntil: "domcontentloaded",
    timeout: 10_000,
  });
  assert.equal(offline?.status(), 200, "Offline navigation did not return the fallback page.");
  await page.getByRole("heading", { name: "You’re offline" }).waitFor();
  assert.match(await page.locator("body").innerText(), /does not store or show personal information/);

  for (const path of ["/api/account/export?kind=account", "/manifest.webmanifest?offline-check=1"]) {
    await assert.rejects(
      page.goto(new URL(path, origin).href, { timeout: 10_000 }),
      /net::ERR_INTERNET_DISCONNECTED/,
      `Offline navigation to ${path} should report a network error.`,
    );
  }

  await context.setOffline(false);
  const recovered = await page.goto(new URL("/login", origin).href);
  assert.equal(recovered?.status(), 200, "Navigation did not recover after connectivity returned.");
  await page.locator(".app-page-enter").waitFor();
  console.log("PASS PWA offline navigation, API and manifest bypass, static-only cache, and online recovery");
} finally {
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const stopped = once(server, "exit");
    server.kill();
    await stopped;
  }
}
