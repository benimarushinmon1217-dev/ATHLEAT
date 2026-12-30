import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const base = new URL(process.env.ATHLEAT_VISUAL_URL ?? "http://127.0.0.1:3528");
if (!["127.0.0.1", "localhost"].includes(base.hostname) || base.protocol !== "http:" ||
  base.pathname !== "/" || base.username || base.password || base.search || base.hash) {
  throw new Error("Use a loopback HTTP origin for ATHLEAT visual verification.");
}
const { ATHLEAT_VISUAL_EMAIL: email, ATHLEAT_VISUAL_PASSWORD: password, ATHLEAT_PLAYWRIGHT_ROOT: toolRoot } = process.env;
const estimateSigningKey = process.env.ATHLEAT_E2E_SIGNING_KEY;
if (Boolean(email) !== Boolean(password) || (email && !/@example\.com$/i.test(email))) {
  throw new Error("Provide both credentials for a disposable, onboarded @example.com fixture account.");
}
const requirePackage = toolRoot ? createRequire(resolve(toolRoot, "package.json")) : createRequire(import.meta.url);
const { chromium } = requirePackage("playwright");
const browser = await chromium.launch({
  ...(process.env.ATHLEAT_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.ATHLEAT_CHROMIUM_EXECUTABLE }
    : {}),
});
const context = await browser.newContext({ acceptDownloads: true });
const allowedOrigins = new Set([base.origin, "http://127.0.0.1:54321", "http://localhost:54321"]);
await context.route("**/*", (route) =>
  allowedOrigins.has(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
);
const page = await context.newPage();
const runtimeErrors = [];
page.on("pageerror", (error) => runtimeErrors.push(error.message));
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
  for (const width of [320, 360, 390, 430, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: width >= 768 ? 900 : 820 });
    for (const theme of ["blue", "dark", "wellness"]) {
      await page.evaluate((value) => {
        window.localStorage.setItem("athleat-theme", value);
      }, theme);
      for (const path of paths) {
        const response = await page.goto(new URL(path, base).href);
        assert.ok(response?.ok(), `Page failed to load: ${path}`);
        assert.equal(new URL(page.url()).pathname, new URL(path, base).pathname, `Unexpected redirect: ${path}`);
        await page.locator(".app-page-enter").last().waitFor();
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

    await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Food" }).click();
    await page.waitForURL((url) => url.pathname === "/nutrition");
    await page.getByRole("heading", { name: "Search for food" }).waitFor();
    await page.locator("#food-search").fill("white rice");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    const riceResult = page.getByRole("listitem").filter({
      hasText: "Cooked white rice",
    }).filter({ has: page.getByRole("button", { name: "Select", exact: true }) });
    await riceResult.waitFor();
    await page.locator("#food-search").fill("pork adobo");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    const foodResults = page.getByRole("region", { name: "Search for food" }).locator("ul").last();
    const firstAdoboResult = foodResults.locator("li").first();
    await firstAdoboResult.getByText("Pork adobo with vegetables", { exact: true }).waitFor();
    assert.match(await firstAdoboResult.innerText(), /^Pork adobo with vegetables\b/, "Home-cooked adobo was not the top food result");
    await page.locator("#food-search").fill("white rice");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await riceResult.waitFor();
    const nutritionDate = await page.getByLabel("View date").inputValue();
    const nutritionExportUrl = new URL("/api/account/export", base);
    for (const [key, value] of Object.entries({
      kind: "nutrition",
      from: nutritionDate,
      to: nutritionDate,
      userId: "not-the-session-user",
    })) nutritionExportUrl.searchParams.set(key, value);
    const loadNutritionExportRiceRows = async () => {
      const response = await context.request.get(nutritionExportUrl.href);
      assert.equal(response.status(), 200, "Signed-in nutrition export failed");
      assert.equal(response.headers()["content-type"], "text/csv; charset=utf-8");
      assert.equal(response.headers()["cache-control"], "private, no-store");
      assert.match(
        response.headers()["content-disposition"],
        new RegExp(`^attachment; filename="athleat-nutrition-${nutritionDate}-to-${nutritionDate}\\.csv"$`),
      );
      const rows = (await response.text()).trimEnd().split(/\r?\n/);
      assert.equal(
        rows[0],
        "local_date,timezone,logged_at,meal_type,food_name_snapshot,source,quantity,quantity_unit,calories,protein_g,carbohydrates_g,fat_g",
      );
      return rows.slice(1)
        .filter((row) => row.includes('"Cooked white rice"'))
        .map((row) => row.split(","));
    };
    const riceRowsBeforeLogging = await loadNutritionExportRiceRows();
    for (const meal of [
      { value: "breakfast", label: "Breakfast" },
      { value: "lunch", label: "Lunch" },
      { value: "dinner", label: "Dinner" },
      { value: "snack", label: "Snack" },
    ]) {
      const mealCard = page.getByRole("region", { name: meal.label, exact: true });
      const existingRiceLogs = await mealCard.getByRole("listitem").filter({ hasText: "Cooked white rice" }).count();
      const caloriesElement = mealCard.locator("h3 + p");
      const previousCalories = Number((await caloriesElement.innerText()).match(/([\d,]+)\s*kcal/)?.[1]?.replaceAll(",", "") ?? 0);
      await riceResult.getByRole("button", { name: "Select", exact: true }).click();
      const confirmForm = page.locator("form").filter({
        has: page.getByRole("heading", { name: "Confirm food and serving" }),
      });
      await confirmForm.getByLabel(/^Quantity/).fill("100");
      await confirmForm.getByRole("combobox", { name: /^Meal/ }).selectOption(meal.value);
      await confirmForm.getByRole("button", { name: "Confirm and log food" }).click();
      await mealCard.getByRole("listitem").filter({ hasText: "Cooked white rice" }).nth(existingRiceLogs).waitFor();
      const expectedCalories = previousCalories + 129;
      await caloriesElement.filter({ hasText: `${expectedCalories} kcal` }).waitFor();
      assert.equal(
        Number((await caloriesElement.innerText()).match(/([\d,]+)\s*kcal/)?.[1]?.replaceAll(",", "") ?? 0),
        expectedCalories,
        `${meal.label} total did not increase by the logged food's calories`,
      );
    }

    const exportedMeals = await loadNutritionExportRiceRows();
    for (const mealType of ["breakfast", "lunch", "dinner", "snack"]) {
      const matchesExpectedRiceRow = (columns) =>
        columns[0] === `"${nutritionDate}"` && columns[3] === `"${mealType}"` &&
        columns[4] === '"Cooked white rice"' && columns[5] === '"local"' &&
        columns[6] === "100" && columns[7] === '"g"' && columns[8] === "129" &&
        columns[9] === "2.1" && columns[10] === "29.7" && columns[11] === "0.2";
      assert.equal(
        exportedMeals.filter(matchesExpectedRiceRow).length,
        riceRowsBeforeLogging.filter(matchesExpectedRiceRow).length + 1,
        `${mealType} export did not add exactly one matching local rice row`,
      );
    }

    const savedMealsSection = page.getByRole("region", { name: "Saved meals" });
    const saveMealDetails = savedMealsSection.locator("details").filter({ hasText: "Save a meal from this day" });
    await saveMealDetails.locator("summary").click();
    const recipeName = `Synthetic browser recipe ${Date.now()}`;
    const saveMealForm = saveMealDetails.locator("form");
    await saveMealForm.getByLabel("Recipe name").fill(recipeName);
    await saveMealForm.getByLabel("Meal to save").selectOption("breakfast");
    await saveMealForm.getByRole("button", { name: "Save meal", exact: true }).click();
    await savedMealsSection.getByRole("status").filter({ hasText: "Meal saved." }).waitFor();

    const planner = page.getByRole("region", { name: "Meal planner" });
    const planRecipeDetails = planner.locator("details").filter({ hasText: "Plan a saved recipe" });
    await planRecipeDetails.locator("summary").click();
    const planRecipeForm = planRecipeDetails.locator("form");
    await planRecipeForm.getByLabel("Recipe").selectOption({ label: recipeName });
    const plannedDateField = planRecipeForm.getByLabel("Planned date");
    const plannerToday = await plannedDateField.getAttribute("min");
    assert.ok(plannerToday, "Meal planner did not expose its local minimum date");
    await plannedDateField.fill(plannerToday);
    const tomorrow = new Date(`${plannerToday}T00:00:00.000Z`);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const tomorrowDate = tomorrow.toISOString().slice(0, 10);
    await planRecipeForm.locator('select[name="meal"]').selectOption("dinner");
    await planRecipeForm.getByLabel("Servings", { exact: true }).fill("2");
    await planRecipeForm.getByRole("button", { name: "Add to plan" }).click();
    await planner.getByRole("status").filter({ hasText: `Meal planned for ${plannerToday}.` }).waitFor();
    const plannerTodayUrl = new URL("/nutrition", base);
    plannerTodayUrl.searchParams.set("date", plannerToday);
    plannerTodayUrl.searchParams.set("planDate", plannerToday);
    plannerTodayUrl.hash = "meal-planner";
    await page.goto(plannerTodayUrl.href);

    const copyDayDetails = planner.locator("details").filter({ hasText: "Copy this day’s meal plan" });
    await copyDayDetails.locator("summary").click();
    await copyDayDetails.locator('input[name="destination"]').fill(tomorrowDate);
    await copyDayDetails.getByRole("button", { name: "Copy planned meals" }).click();
    await planner.getByRole("status").filter({ hasText: `copied to ${tomorrowDate}.` }).waitFor();
    const plannerDates = planner.getByRole("navigation", { name: "Meal planning dates" });
    await plannerDates.getByRole("link", { name: "Next day" }).click();
    await page.waitForURL((url) => url.searchParams.get("planDate") === tomorrowDate);
    const copiedPlan = planner.getByRole("listitem").filter({ hasText: recipeName });
    await copiedPlan.waitFor();
    await plannerDates.getByRole("link", { name: "Previous day" }).click();
    await page.waitForURL((url) => url.searchParams.get("planDate") === plannerToday);
    const currentPlan = planner.getByRole("listitem").filter({ hasText: recipeName });
    await currentPlan.locator("summary").click();
    const dinnerCard = page.getByRole("region", { name: "Dinner", exact: true });
    const previousRiceLogs = await dinnerCard.getByRole("listitem").filter({ hasText: "Cooked white rice" }).count();
    await currentPlan.getByRole("button", { name: "Confirm and log meal" }).click();
    await planner.getByRole("status").filter({ hasText: "Meal added to your food log." }).waitFor();
    await page.reload();
    await dinnerCard.getByRole("listitem").filter({ hasText: "Cooked white rice" }).nth(previousRiceLogs).waitFor();

    await page.locator("#main-content").getByText("Estimate a meal from a description", { exact: true }).click();
    const estimateSection = page.locator('section[aria-labelledby="ai-meal-heading"]');
    await estimateSection.getByLabel("Describe your meal").fill("100 g synthetic test meal");
    const estimatePayload = {
      version: 1,
      name: "Synthetic AI estimate",
      quantity: 100,
      unit: "g",
      calories: 123,
      proteinG: 4,
      carbohydratesG: 20,
      fatG: 3,
      confidence: "medium",
      notes: "Synthetic browser verification estimate.",
    };
    const encodedEstimate = Buffer.from(JSON.stringify(estimatePayload)).toString("base64url");
    const estimateToken = estimateSigningKey
      ? `${encodedEstimate}.${createHmac("sha256", estimateSigningKey)
        .update(`athleat-food-estimate-v1:${encodedEstimate}`).digest("base64url")}`
      : null;
    let estimateAttempt = 0;
    await page.route("**/api/nutrition/interpret", async (route) => {
      estimateAttempt += 1;
      if (estimateAttempt === 1) {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "Temporary AI service error." }),
        });
      } else if (estimateToken) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            foods: [{
              token: estimateToken,
              name: estimatePayload.name,
              quantity: estimatePayload.quantity,
              unit: estimatePayload.unit,
              calories: estimatePayload.calories,
              protein_g: estimatePayload.proteinG,
              carbohydrates_g: estimatePayload.carbohydratesG,
              fat_g: estimatePayload.fatG,
              confidence: estimatePayload.confidence,
              quantity_assumed: false,
              preparation: "Synthetic test fixture.",
              uncertainty: "Not a real nutrition estimate.",
            }],
          }),
        });
      } else {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "AI meal interpretation is not configured. Food search and manual logging remain available." }),
        });
      }
    });
    await estimateSection.getByRole("button", { name: "Analyze meal" }).click();
    await estimateSection.getByRole("alert").filter({ hasText: "Temporary AI service error." }).waitFor();
    assert.equal(await estimateSection.getByRole("alert").innerText(), "Temporary AI service error.");
    await estimateSection.getByRole("button", { name: "Analyze meal" }).click();
    if (estimateToken) {
      await estimateSection.getByText("AI estimate · medium confidence").waitFor();
      await estimateSection.getByLabel("Meal category").selectOption("snack");
      const snackCard = page.getByRole("region", { name: "Snack", exact: true });
      const previousSnackEntries = await snackCard.getByRole("listitem").count();
      await estimateSection.getByRole("button", { name: "Confirm and Log Meal" }).click();
      await estimateSection.getByRole("status").filter({ hasText: /^Meal saved for / }).waitFor();
      await page.waitForFunction((expectedCount) =>
        document.querySelectorAll('section[aria-labelledby="meal-snack"] ul > li').length === expectedCount,
      previousSnackEntries + 1);
      const estimateLog = snackCard.getByRole("listitem").filter({ hasText: "Synthetic AI estimate" }).last();
      await estimateLog.waitFor();
      await estimateLog.getByText("Details", { exact: true }).click();
      await estimateLog.getByText("AI-estimated nutrition · unverified").waitFor();
    } else {
      const configurationError = estimateSection.getByRole("alert").filter({ hasText: "AI meal interpretation is not configured" });
      await configurationError.waitFor();
      assert.match(await configurationError.innerText(), /AI meal interpretation is not configured/);
    }

    await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Training" }).click();
    await page.waitForURL((url) => url.pathname === "/workouts");
    await page.getByRole("button", { name: "Start workout" }).waitFor();
    const historyDetails = page.locator("details").filter({ hasText: /^Progress and workout history/ }).first();
    await historyDetails.locator("summary").first().click();
    const trainingSummary = page.locator('section[aria-labelledby="workout-stats-heading"]');
    await trainingSummary.getByRole("heading", { name: "Training summary" }).waitFor();
    const metricValue = async (label) => {
      const metric = trainingSummary.locator("article").filter({ hasText: label });
      return Number((await metric.locator("p").nth(1).innerText()).replaceAll(",", ""));
    };
    const initialTrainingMetrics = {
      Workouts: await metricValue("Workouts"),
      "Completed sets": await metricValue("Completed sets"),
      Repetitions: await metricValue("Repetitions"),
    };
    await page.getByLabel("Workout name").fill("Synthetic browser workout");
    await page.getByRole("button", { name: "Start workout" }).click();
    const exerciseSearch = page.getByRole("searchbox", { name: "Search exercises" });
    if (!await exerciseSearch.isVisible()) await page.getByText("Browse exercises", { exact: true }).click();
    for (const exercise of [
      { name: "Push-up", repetitions: "12", load: null },
      { name: "Goblet squat", repetitions: "8", load: "10" },
    ]) {
      await exerciseSearch.fill(exercise.name);
      await page.getByRole("button", { name: `Add ${exercise.name} to workout` }).click();
      const activeWorkout = page.locator('#main-content section[aria-labelledby="active-workout-heading"]');
      const exerciseCard = activeWorkout.locator("article").filter({ hasText: exercise.name }).first();
      await exerciseCard.getByRole("button", { name: "Add set", exact: true }).click();
      await exerciseCard.getByLabel("Repetitions").fill(exercise.repetitions);
      if (exercise.load) await exerciseCard.getByLabel(/^External load/).fill(exercise.load);
      await exerciseCard.getByRole("button", { name: "Complete set 1" }).click();
      await exerciseCard.getByRole("button", { name: "Mark set 1 incomplete" }).waitFor();
    }
    const activeWorkout = page.locator('#main-content section[aria-labelledby="active-workout-heading"]');
    const pushupCard = activeWorkout.locator("article").filter({ hasText: "Push-up" }).first();
    await pushupCard.getByLabel("Repetitions").fill("15");
    await pushupCard.getByRole("button", { name: "Save set" }).click();
    await pushupCard.getByRole("button", { name: "Mark set 1 incomplete" }).waitFor();
    await page.reload();
    const restoredWorkout = page.locator('#main-content section[aria-labelledby="active-workout-heading"]');
    await restoredWorkout.waitFor({ state: "visible" });
    const restoredPushup = restoredWorkout.locator("article").filter({ hasText: "Push-up" }).first();
    assert.equal(await restoredPushup.getByLabel("Repetitions").inputValue(), "15", "Edited set repetitions did not survive refresh");
    await restoredPushup.getByRole("button", { name: "Mark set 1 incomplete" }).click();
    await restoredPushup.getByRole("button", { name: "Complete set 1" }).waitFor();
    await restoredPushup.getByRole("button", { name: "Complete set 1" }).click();
    await restoredPushup.getByRole("button", { name: "Mark set 1 incomplete" }).waitFor();

    const restTimer = restoredWorkout.getByRole("region", { name: "Rest timer" });
    await restTimer.getByRole("button", { name: "Pause" }).waitFor();
    await page.reload();
    const restoredTimer = restoredWorkout.getByRole("region", { name: "Rest timer" });
    await restoredTimer.getByRole("button", { name: "Pause" }).waitFor();
    const timerText = await restoredTimer.getByRole("timer").innerText();
    const timerMatch = timerText.match(/^(\d+):(\d{2})$/);
    assert.ok(timerMatch, `Rest timer did not restore a valid display: ${timerText}`);
    const remainingSeconds = Number(timerMatch[1]) * 60 + Number(timerMatch[2]);
    assert.ok(remainingSeconds > 0 && remainingSeconds <= 90, "Rest timer did not restore its running deadline");
    await restoredTimer.getByRole("button", { name: "Pause" }).click();
    await restoredTimer.getByRole("button", { name: "Resume" }).waitFor();
    await restoredTimer.getByRole("button", { name: "Resume" }).click();
    await restoredTimer.getByRole("button", { name: "Reset" }).click();
    await restoredTimer.getByRole("button", { name: "Start rest" }).waitFor();
    await restoredTimer.locator('input[type="number"]').fill("45");
    await restoredTimer.getByRole("button", { name: "Start rest" }).click();
    await restoredTimer.getByRole("button", { name: "Pause" }).waitFor();
    await restoredTimer.getByRole("button", { name: "Reset" }).click();

    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Finish workout" }).click();
    await page.getByRole("button", { name: "Start workout" }).waitFor();
    await page.reload();
    await page.getByRole("button", { name: "Start workout" }).waitFor();
    const reloadedHistory = page.locator("details").filter({ hasText: /^Progress and workout history/ }).first();
    await reloadedHistory.locator("summary").first().click();
    await trainingSummary.getByRole("heading", { name: "Training summary" }).waitFor();
    for (const [label, increase] of [["Workouts", 1], ["Completed sets", 2], ["Repetitions", 23]]) {
      assert.equal(await metricValue(label), initialTrainingMetrics[label] + increase, `${label} did not reflect the completed workout`);
    }
    await page.getByRole("heading", { name: "Exercise progression" }).waitFor();
    await page.getByRole("heading", { name: "Push-up", exact: true }).waitFor();
    await page.getByRole("heading", { name: "Goblet squat", exact: true }).waitFor();

    await page.goto(new URL("/settings/profile?section=targets", base).href);
    await page.getByLabel("Calories (kcal)").fill("2300");
    await page.getByLabel("Protein (g)").fill("130");
    await page.getByLabel("Carbohydrates (g)").fill("288");
    await page.getByLabel("Fat (g)").fill("70");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.getByRole("heading", { name: "Review", exact: true }).waitFor();
    await page.getByRole("button", { name: "Confirm and save" }).click();
    await page.getByRole("heading", { name: "Nutrition target history" }).waitFor();
    await page.getByText("2,300 kcal/day", { exact: true }).waitFor();

    await page.goto(new URL("/progress?view=reports", base).href);
    const reportPeriod = page.getByRole("group", { name: "Report period" });
    const weekReport = reportPeriod.getByRole("button", { name: "Last complete week", exact: true });
    const monthReport = reportPeriod.getByRole("button", { name: "Last complete month", exact: true });
    await weekReport.waitFor();
    assert.equal(await weekReport.getAttribute("aria-pressed"), "true");
    const reportDates = page.getByRole("status").filter({ hasText: /days in your local calendar/ });
    const weekDates = await reportDates.innerText();
    await monthReport.click();
    assert.equal(await monthReport.getAttribute("aria-pressed"), "true");
    await page.waitForFunction((previousDates) => {
      const status = [...document.querySelectorAll('[role="status"]')].find(
        (element) => /days in your local calendar/.test(element.innerText),
      );
      return Boolean(status && status.innerText.trim() !== previousDates.trim());
    }, weekDates);
    assert.notEqual(await reportDates.innerText(), weekDates, "Changing report period did not update the reporting dates");
  }
  assert.deepEqual(cases, [], "Responsive verification found regressions");
  assert.deepEqual(runtimeErrors, [], "Browser runtime errors were logged.");
  console.log(`Passed ${paths.length * 24} viewport, theme and route combinations (${email ? "authenticated" : "public"}).`);
} finally {
  await browser.close();
}
