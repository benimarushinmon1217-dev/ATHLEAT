import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(
    process.cwd(),
    "src",
    "features",
    "nutrition",
    "components",
    "nutrition-tracker.tsx",
  ),
  "utf8",
);
const aiComposerSource = readFileSync(
  join(
    process.cwd(),
    "src",
    "features",
    "nutrition",
    "components",
    "ai-meal-composer.tsx",
  ),
  "utf8",
);
const foodDescriptionSource = readFileSync(
  join(
    process.cwd(),
    "src",
    "features",
    "nutrition",
    "components",
    "food-description-search.tsx",
  ),
  "utf8",
);

describe("nutrition page section order", () => {
  it("renders the summary, AI composer, search/custom foods row, then meal history", () => {
    const summary = source.indexOf('aria-labelledby="daily-summary-heading"');
    const aiComposer = source.indexOf("<AiMealComposer");
    const columns = source.indexOf('className="mt-7 grid gap-6 md:grid-cols-2"');
    const foodSearch = source.indexOf('aria-labelledby="food-search-heading"');
    const customFoods = source.indexOf("Custom foods");
    const mealHistory = source.indexOf('aria-labelledby="meal-history-heading"');

    expect(summary).toBeGreaterThan(-1);
    expect(aiComposer).toBeGreaterThan(summary);
    expect(columns).toBeGreaterThan(aiComposer);
    expect(foodSearch).toBeGreaterThan(columns);
    expect(customFoods).toBeGreaterThan(foodSearch);
    expect(mealHistory).toBeGreaterThan(customFoods);
  });

  it("uses a single-column mobile layout and equal responsive columns", () => {
    expect(source).toContain('className="mt-7 grid gap-6 md:grid-cols-2"');
    expect(source).toContain(
      'className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"',
    );
    expect(source).toContain('aria-labelledby="food-search-heading"');
    expect(source).not.toContain('id="food-provider"');
    expect(source).not.toContain('<option value="usda">');
    expect(source).toContain("Custom foods");
  });

  it("keeps the default food flow focused and groups secondary tools", () => {
    expect(source).not.toContain('aria-label="Nutrition sections"');
    expect(source).not.toContain("respect its public rate limit");
    expect(source).toContain("Estimate a meal from a description");
    expect(source).toContain("More ways to add food");
    expect(source).toMatch(/new Map\([\s\S]*\.\.\.recentFoods, \.\.\.frequentFoods/);
    expect(source).toContain('window.location.hash === "#food-barcode"');
  });

  it("announces recent-food lookup failures but keeps the first-use message informational", () => {
    expect(source).toContain('role={discoveryAvailable ? undefined : "alert"}');
    expect(source).toContain("Foods you log will appear here.");
    expect(source).toContain("Recent foods are temporarily unavailable.");
  });

  it("lets the user change the historical date and retains the independently selected planner date", () => {
    expect(source).toMatch(/name="date"\s+key=\{localDate\}\s+defaultValue=\{localDate\}/);
    expect(source).toContain('type="hidden" name="planDate" value={planDate}');
    expect(source).toMatch(/id="barcode-tools"[\s\S]{0,190}lookupBarcode\(barcode\)/);
  });

  it("clears the previous food before loading a newly selected food", () => {
    const selectFood = source.slice(
      source.indexOf("async function selectFood("),
      source.indexOf("function chooseCustomFood(", source.indexOf("async function selectFood(")),
    );

    expect(selectFood).toMatch(
      /setSelectedFood\(null\);\s*setSelectedCustomFood\(null\);\s*try\s*\{/,
    );
  });

  it("clears stale selections only when a valid new search or barcode lookup starts", () => {
    const searchStart = source.indexOf("const searchFoods = useCallback(");
    const searchEnd = source.indexOf("async function lookupBarcode(", searchStart);
    const search = source.slice(searchStart, searchEnd);
    const shortQuery = search.indexOf("if (searchTerm.trim().length < 2)");
    const shortQueryReturn = search.indexOf("return;", shortQuery);
    const searchSelectionReset = search.indexOf("setSelectedFood(null);");

    const barcodeStart = source.indexOf("async function lookupBarcode(");
    const barcodeEnd = source.indexOf("async function selectFood(", barcodeStart);
    const barcode = source.slice(barcodeStart, barcodeEnd);
    const invalidBarcode = barcode.indexOf("if (!productBarcodePattern.test(code))");
    const invalidBarcodeReturn = barcode.indexOf("return;", invalidBarcode);
    const barcodeSelectionReset = barcode.indexOf("setSelectedFood(null);");

    expect(searchSelectionReset).toBeGreaterThan(shortQueryReturn);
    expect(searchSelectionReset).toBeLessThan(search.indexOf("const controller = new AbortController();"));
    expect(search).toContain("setSelectedCustomFood(null);");
    expect(barcodeSelectionReset).toBeGreaterThan(invalidBarcodeReturn);
    expect(barcodeSelectionReset).toBeLessThan(barcode.indexOf("/api/nutrition/barcode?code="));
    expect(barcode).toContain("setSelectedCustomFood(null);");
  });

  it("clears previous search feedback and results when the query changes", () => {
    const inputStart = source.indexOf('id="food-search"');
    const inputChangeStart = source.indexOf("onChange={(event) => {", inputStart);
    const inputChangeEnd = source.indexOf("className={fieldClass()}", inputChangeStart);
    const inputChange = source.slice(inputChangeStart, inputChangeEnd);
    const searchStart = source.indexOf("const searchFoods = useCallback(");
    const searchEnd = source.indexOf("async function lookupBarcode(", searchStart);
    const search = source.slice(searchStart, searchEnd);

    expect(inputChange).toContain("activeSearch.current?.abort();");
    expect(inputChange).toContain("requestId.current += 1;");
    expect(inputChange).toContain("setSearchPending(false);");
    expect(inputChange).toContain("setResults([]);");
    expect(inputChange).toContain("setFeedback(null);");
    expect(search).toMatch(/const currentRequest = \+\+requestId\.current;/);
    expect(search).toContain("if (currentRequest !== requestId.current) return;");
  });

  it("ignores a stale provider response after selecting a custom food", () => {
    const selectFood = source.slice(
      source.indexOf("async function selectFood("),
      source.indexOf("function chooseCustomFood(", source.indexOf("async function selectFood(")),
    );
    const chooseCustomFood = source.slice(
      source.indexOf("function chooseCustomFood("),
      source.indexOf("function selectDiscoveredFood(", source.indexOf("function chooseCustomFood(")),
    );

    expect(source).toMatch(/const detailRequestId = useRef\(0\);/);
    expect(selectFood).toMatch(/const currentRequest = \+\+detailRequestId\.current;/);
    expect(selectFood).toMatch(/if \(currentRequest !== detailRequestId\.current\) return;/);
    expect(selectFood).toMatch(/if \(currentRequest === detailRequestId\.current\) setDetailPending\(false\);/);
    expect(chooseCustomFood).toMatch(/detailRequestId\.current \+= 1;\s*setDetailPending\(false\);/);
  });

  it("wires search submissions and result selection through the food APIs", () => {
    expect(source).toMatch(
      /event\.preventDefault\(\);\s*setDescribedFood\(null\);\s*void searchFoods\(query\.trim\(\)\);/,
    );
    expect(source).toMatch(
      /new URLSearchParams\(\{\s*q: searchTerm,\s*provider,/,
    );
    expect(source).toMatch(
      /fetch\(`\/api\/nutrition\/search\?\$\{params\}`,\s*\{\s*signal: controller\.signal,/,
    );
    expect(source).toMatch(
      /onClick=\{\(\) => void selectFood\(food,[\s\S]{0,260}\)\}/,
    );
    expect(source).toMatch(
      /fetch\(\s*`\/api\/nutrition\/foods\/\$\{food\.provider\}\/\$\{encodeURIComponent\(food\.providerId\)\}`/,
    );
  });

  it("passes the chosen portion, meal category, and viewed date into the save action", () => {
    const submitFoodLog = source.slice(
      source.indexOf("function submitFoodLog("),
      source.indexOf("function submitCustomFood(", source.indexOf("function submitFoodLog(")),
    );

    expect(source).toMatch(/type="date"\s+name="date"[\s\S]{0,80}defaultValue=\{localDate\}/);
    expect(source).toMatch(/type="number"[\s\S]{0,180}value=\{quantity\}[\s\S]{0,100}setQuantity\(event\.target\.value\)/);
    expect(source).toMatch(/<select\s+value=\{mealType\}[\s\S]{0,130}setMealType\(event\.target\.value as MealType\)/);
    expect(submitFoodLog).toMatch(
      /logFood\(\{[\s\S]*?quantity,[\s\S]*?quantityUnit: selectedDetails\.basisUnit,[\s\S]*?mealType,[\s\S]*?localDate,\s*\}\)/,
    );
  });

  it("shows save failures without refreshing and refreshes nutrition totals after success", () => {
    const submitFoodLog = source.slice(
      source.indexOf("function submitFoodLog("),
      source.indexOf("function submitCustomFood(", source.indexOf("function submitFoodLog(")),
    );
    const failure = submitFoodLog.indexOf("if (!result.ok)");
    const refresh = submitFoodLog.indexOf("router.refresh()");

    expect(submitFoodLog).toContain('setFeedback({ message: result.error, role: "alert" });');
    expect(failure).toBeGreaterThan(-1);
    expect(refresh).toBeGreaterThan(failure);
    expect(submitFoodLog.slice(failure, refresh)).toContain("return;");
    expect(submitFoodLog).toContain('setFeedback({ message: "Food added to your meal.", role: "status" });');
  });

  it("locks the food-log draft and selection controls while a save is pending", () => {
    expect(source).toMatch(/value=\{quantity\}\s+disabled=\{isPending\}/);
    expect(source).toMatch(/<select\s+value=\{mealType\}\s+disabled=\{isPending\}/);
    expect(source).toMatch(/disabled=\{isPending \|\| detailPending\}[\s\S]{0,240}>\s*\{detailPending \? "Loading…" : "Select"\}/);
    expect(source).toMatch(/disabled=\{isPending\}[\s\S]{0,180}Cancel/);
    expect(source).toMatch(/onClick=\{\(\) => chooseCustomFood\(food\)\}\s+disabled=\{isPending\}/);
    expect(source).toContain("FoodDescriptionSearch onSearch={searchDescribedFood} disabled={isPending}");
    expect(foodDescriptionSource).toContain("disabled?: boolean;");
    expect(foodDescriptionSource).toContain("disabled={disabled || food.foodName.trim().length < 2}");

    const customFoodForm = source.slice(
      source.indexOf("function CustomFoodForm("),
      source.indexOf("function FoodLogRow(", source.indexOf("function CustomFoodForm(")),
    );
    expect(customFoodForm).toContain('name="name" defaultValue={food?.name} disabled={disabled}');
    expect(customFoodForm).toContain('name="servingUnit" defaultValue={food?.serving_unit ?? "g"} disabled={disabled}');
    expect(customFoodForm).toContain('onCancel} disabled={disabled}');
  });

  it("handles rejected meal, custom food, edit, and delete requests", () => {
    expect(source).toContain("runNutritionActionSafely");
    for (const [start, end] of [
      ["function submitFoodLog(", "function submitCustomFood("],
      ["function submitCustomFood(", "function saveEdit("],
      ["function saveEdit(", "function removeLog("],
      ["function removeLog(", "function historyLink("],
    ]) {
      const handler = source.slice(
        source.indexOf(start),
        source.indexOf(end, source.indexOf(start) + start.length),
      );
      expect(handler).toContain("runNutritionActionSafely");
      expect(handler).toContain('setFeedback({ message: result.error, role: "alert" })');
    }
  });

  it("announces nutrition request failures as alerts and keeps expected updates polite", () => {
    const normalized = source.replace(/\r\n/g, "\n");

    expect(normalized).toContain('message: error instanceof Error ? error.message : "Food search failed.",\n          role: "alert",');
    expect(normalized).toContain('setFeedback({ message: "Enter a product barcode containing 8 to 14 digits.", role: "alert" });');
    expect(normalized).toContain('message: error instanceof Error ? error.message : "Barcode lookup failed.",\n          role: "alert",');
    expect(normalized).toContain('message: "The food uses a different quantity unit. Review the serving before logging.",\n          role: "status",');
    expect(normalized).toContain('role={feedback.role}');
    expect(normalized).toContain('role="status"\n              className="mt-3 rounded-xl border border-amber-200');
  });

  it("shows retry feedback when an estimated meal save rejects", () => {
    const confirmMeal = aiComposerSource.slice(
      aiComposerSource.indexOf("function confirmMeal()"),
      aiComposerSource.indexOf("return (", aiComposerSource.indexOf("function confirmMeal()")),
    );
    expect(confirmMeal).toContain("runNutritionActionSafely");
    expect(confirmMeal).toContain("setInputError(result.error);");
    expect(confirmMeal.indexOf("setInputError(result.error);")).toBeLessThan(
      confirmMeal.indexOf("setItems([]);"),
    );
  });

  it("locks estimated meal review controls while saving the reviewed meal", () => {
    const normalized = aiComposerSource.replace(/\r\n/g, "\n");
    const review = normalized.slice(
      normalized.indexOf('<fieldset\n          disabled={saving}'),
      normalized.indexOf("</fieldset>", normalized.indexOf('<fieldset\n          disabled={saving}')),
    );
    expect(review).toContain('disabled={saving}');
    expect(review).toContain('onChange={(event) => updateItem(item.key, { name: event.target.value })}');
    expect(review).toContain("Add to review");
    expect(review).toContain("Confirm and Log Meal");
  });

  it("prevents duplicate estimates and cancels an in-flight request when the composer unmounts", () => {
    const normalized = aiComposerSource.replace(/\r\n/g, "\n");
    const analyzeMeal = normalized.slice(
      normalized.indexOf("async function analyzeMeal("),
      normalized.indexOf("function updateItem(", normalized.indexOf("async function analyzeMeal(")),
    );

    expect(normalized).toContain(
      "useEffect(() => () => analysisController.current?.abort(), []);",
    );
    expect(analyzeMeal).toMatch(/if \(analysisController\.current\) return;/);
    expect(analyzeMeal).toMatch(
      /fetch\("\/api\/nutrition\/interpret", \{[\s\S]*?signal: controller\.signal,/,
    );
    expect(analyzeMeal).toContain("if (controller.signal.aborted) return;");
  });

  it("keeps the food editor open until a save succeeds", () => {
    const foodLogRow = source.slice(
      source.indexOf("function FoodLogRow("),
      source.indexOf("function quantityLabel(", source.indexOf("function FoodLogRow(")),
    );
    expect(foodLogRow).toMatch(
      /const saved = await onSave\(log\.id, log\.updated_at, quantity, mealType\);\s*if \(saved\) setEditing\(false\);/,
    );
    expect(foodLogRow).toMatch(/type="number"[\s\S]*?disabled=\{disabled\}/);
    expect(foodLogRow).toMatch(/<select\s+disabled=\{disabled\}/);
  });

  it("forwards the displayed version when saving an edited custom food", () => {
    const submitCustomFood = source.slice(
      source.indexOf("function submitCustomFood("),
      source.indexOf("function saveEdit(", source.indexOf("function submitCustomFood(")),
    );
    expect(submitCustomFood).toContain(
      "updateCustomFood(customFoodToEdit.id, customFoodToEdit.updated_at, values)",
    );
  });

  it("forwards the displayed version when deleting a food log", () => {
    const foodLogRow = source.slice(
      source.indexOf("function FoodLogRow("),
      source.indexOf("function quantityLabel(", source.indexOf("function FoodLogRow(")),
    );
    expect(foodLogRow).toContain("onDelete(log.id, log.updated_at)");
    expect(source).toContain("function removeLog(id: string, updatedAt: string)");
  });

  it("keeps the planner and saved-meal reset keys distinct when their dates match", () => {
    expect(source).toContain('key={`meal-planner-${planDate}`}');
    expect(source).toContain('key={`saved-meals-${localDate}`}');
  });

  it("keeps local food results available and asks before searching packaged alternatives", () => {
    expect(source).toContain('searchFoods(query.trim(), "open_food_facts", true)');
    expect(source).toContain("Search packaged foods too");
    expect(source).toContain("Packaged food search is unavailable right now. Your home-cooked reference is still available.");
    expect(source).toMatch(
      /preserveLocalResults\s*\? \[\.\.\.previous\.filter\(\(food\) => food\.provider === "local"\), \.\.\.matches\]/,
    );
  });

  it("does not request USDA details for historical saved foods", () => {
    const start = source.indexOf("function selectDiscoveredFood(");
    const end = source.indexOf("function favoriteSelectedFood(", start);
    const selection = source.slice(start, end);

    expect(selection).toMatch(
      /if \(food\.provider === "usda"\) \{[\s\S]*?setFeedback\([\s\S]*?return;[\s\S]*?\}/,
    );
    expect(selection).toContain("USDA-backed food details are disabled in this Philippines-only setup.");
    expect(selection.indexOf('if (food.provider === "usda")')).toBeLessThan(
      selection.indexOf("void selectFood("),
    );
  });

  it("allows a retry after packaged search errors without removing local foods", () => {
    expect(source).toMatch(
      /if \(preserveLocalResults && warnings\.length > 0\) \{\s*setPackagedSearchAttempted\(false\);\s*\}/,
    );
    expect(source).toMatch(
      /if \(preserveLocalResults\) \{\s*setPackagedSearchAttempted\(false\);\s*setResults\(\(previous\) => previous\.filter\(\(food\) => food\.provider === "local"\)\)/,
    );
  });

  it("keys provider warnings by provider instead of message text", () => {
    expect(source).toContain("toProviderWarnings(parsed.data.errors)");
    expect(source).toMatch(
      /providerErrors\.map\(\(\{ provider, message \}\)[\s\S]*?key=\{provider\}/,
    );
  });

  it("replaces a failed provider image with a neutral decorative thumbnail", () => {
    const image = source.slice(
      source.indexOf("function FoodThumbnail("),
      source.indexOf("function sourceLabel(", source.indexOf("function FoodThumbnail(")),
    );

    expect(image).toContain("onError={() => setFailed(true)}");
    expect(image).toMatch(/if \(failed\)[\s\S]*aria-hidden="true"[\s\S]*<Utensils size=\{18\}/);
    expect(source).toContain("<FoodThumbnail key={food.imageUrl} src={food.imageUrl} />");
  });
});
