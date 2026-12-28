import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const base = new URL(process.env.ATHLEAT_VISUAL_URL ?? "http://127.0.0.1:3528");
if (!["127.0.0.1", "localhost"].includes(base.hostname) || base.protocol !== "http:" ||
  base.pathname !== "/" || base.username || base.password || base.search || base.hash) {
  throw new Error("Use a loopback HTTP origin for ATHLEAT visual verification.");
}
const { ATHLEAT_VISUAL_EMAIL: email, ATHLEAT_VISUAL_PASSWORD: password, ATHLEAT_PLAYWRIGHT_ROOT: toolRoot } = process.env;
if (Boolean(email) !== Boolean(password) || (email && !/@example\.com$/i.test(email))) {
  throw new Error("Provide both credentials for a disposable, onboarded @example.com fixture account.");
}
const requirePackage = toolRoot ? createRequire(resolve(toolRoot, "package.json")) : createRequire(import.meta.url);
const { chromium } = requirePackage("playwright");
const browser = await chromium.launch();
const context = await browser.newContext({ acceptDownloads: true });
const allowedOrigins = new Set([base.origin, "http://127.0.0.1:54321", "http://localhost:54321"]);
await context.route("**/*", (route) =>
  allowedOrigins.has(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
);
const page = await context.newPage();
const screenshots = process.env.ATHLEAT_VISUAL_SCREENSHOTS === "1";
const outputDir = resolve("test-results", "responsive");
if (screenshots) await mkdir(outputDir, { recursive: true });

try {
  await page.goto(new URL("/login", base).href);
  assert.equal(new URL(page.url()).origin, base.origin);
  if (email && password) {
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL((url) => url.origin === base.origin && url.pathname === "/");
    await page.getByRole("heading", { name: "Today’s overview" }).waitFor();
  }

  const paths = email ? [
    "/", "/nutrition", "/workouts", "/progress", "/progress?view=body",
    "/progress?view=reports", "/calendar", "/settings", "/settings/profile?section=targets",
  ] : ["/login", "/register", "/forgot-password"];
  const cases = [];
  for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: width >= 768 ? 900 : 820 });
    for (const theme of ["blue", "dark", "wellness"]) {
      await page.evaluate((value) => {
        window.localStorage.setItem("athleat-theme", value);
      }, theme);
      for (const path of paths) {
        const response = await page.goto(new URL(path, base).href);
        assert.ok(response?.ok(), `Page failed to load: ${path}`);
        assert.equal(new URL(page.url()).pathname, new URL(path, base).pathname, `Unexpected redirect: ${path}`);
        await page.locator(`html[data-theme="${theme}"]`).waitFor();
        const overflow = await page.evaluate(() => {
          const left = window.scrollX;
          const top = window.scrollY;
          window.scrollTo(left + 1, top);
          const canScrollHorizontally = window.scrollX > left;
          window.scrollTo(left, top);
          return canScrollHorizontally;
        });
        if (overflow) cases.push(`${width}px ${theme} ${path} overflows horizontally`);
        if (email) {
          const navigation = page.getByRole("navigation", { name: width < 1024 ? "Mobile navigation" : "Main navigation" });
          if (!await navigation.isVisible()) cases.push(`${width}px ${theme} ${path} has no visible primary navigation`);
          const active = navigation.locator('a[aria-current="page"]');
          if (await active.count() !== 1) cases.push(`${width}px ${theme} ${path} has no unique active destination`);
        }
        if (screenshots) {
          const name = path === "/" ? "dashboard" : path.slice(1).replaceAll(/[^a-z0-9]+/gi, "-");
          await page.screenshot({ path: resolve(outputDir, `${width}-${theme}-${name}.png`), fullPage: true });
        }
      }
    }
  }
  if (email) {
    await page.setViewportSize({ width: 390, height: 820 });
    await page.goto(new URL("/progress?view=body", base).href);
    const checkinButton = page.getByRole("button", { name: "Add check-in" });
    await checkinButton.click();
    const checkinDialog = page.getByRole("dialog", { name: "Add Progress Check-in" });
    await checkinDialog.waitFor({ state: "visible" });
    const checkinDate = checkinDialog.locator('input[type="date"]');
    assert.equal(await checkinDate.evaluate((element) => element === document.activeElement), true, "Check-in dialog did not focus its first field");
    await page.keyboard.press("Shift+Tab");
    const saveCheckin = checkinDialog.getByRole("button", { name: "Save check-in" });
    assert.equal(await saveCheckin.evaluate((element) => element === document.activeElement), true, "Shift+Tab escaped the check-in dialog");
    await page.keyboard.press("Tab");
    assert.equal(await checkinDate.evaluate((element) => element === document.activeElement), true, "Tab escaped the check-in dialog");
    await page.keyboard.press("Escape");
    await checkinDialog.waitFor({ state: "hidden" });
    assert.equal(await checkinButton.evaluate((element) => element === document.activeElement), true, "Closing the check-in dialog did not restore focus");

    await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Calendar" }).click();
    await page.waitForURL((url) => url.pathname === "/calendar");
    await page.getByRole("heading", { name: "Fitness calendar" }).waitFor();
    const exportResponse = await context.request.get(new URL("/api/account/export?kind=weight", base).href);
    assert.equal(exportResponse.status(), 200, "Signed-in weight export failed");
    assert.match(exportResponse.headers()["content-disposition"], /attachment/);
    assert.equal(exportResponse.headers()["cache-control"], "private, no-store");

    const accountResponse = await context.request.get(new URL("/api/account/export?kind=account&userId=not-the-session-user", base).href);
    assert.equal(accountResponse.status(), 200, "Signed-in account export failed");
    assert.equal(accountResponse.headers()["content-type"], "application/json; charset=utf-8");
    assert.equal(accountResponse.headers()["cache-control"], "private, no-store");
    const accountExport = await accountResponse.json();
    assert.equal(accountExport.version, 1);
    assert.equal(String(accountExport.data.auth_user.email).toLowerCase(), email.toLowerCase());
    assert.ok(
      accountExport.data.profiles?.some((profile) => profile.id === accountExport.data.auth_user.id),
      "Account export did not include the authenticated user's profile",
    );
  }
  assert.deepEqual(cases, [], "Responsive verification found regressions");
  console.log(`Passed ${paths.length * 21} viewport, theme and route combinations (${email ? "authenticated" : "public"}).`);
} finally {
  await browser.close();
}
