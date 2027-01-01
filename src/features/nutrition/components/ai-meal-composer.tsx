"use client";

import {
  Check,
  LoaderCircle,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { z } from "zod";

import {
  calculateEstimatedMealItem,
  convertEstimateQuantity,
  estimateQuantityToBasis,
  type EstimateDisplayUnit,
} from "@/domain/nutrition/estimated-meal";
import { roundNutritionForDisplay } from "@/domain/nutrition/calculations";
import type { MealType, NutritionUnit } from "@/domain/nutrition/types";
import { logEstimatedMeal } from "@/features/nutrition/estimated-actions";
import { runNutritionActionSafely } from "@/features/nutrition/nutrition-action-safety";

const responseSchema = z.object({
  error: z.string().optional(),
  foods: z.array(
    z.object({
      token: z.string(),
      name: z.string(),
      quantity: z.number(),
      unit: z.enum(["g", "ml", "serving"]),
      calories: z.number(),
      protein_g: z.number(),
      carbohydrates_g: z.number(),
      fat_g: z.number(),
      confidence: z.enum(["low", "medium", "high"]),
      quantity_assumed: z.boolean(),
      preparation: z.string(),
      uncertainty: z.string(),
    }),
  ).optional(),
});

const mealOptions: { value: MealType; label: string }[] = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
];

type DisplayUnit = EstimateDisplayUnit;
type ReviewItem = {
  key: string;
  kind: "ai" | "manual";
  token?: string;
  name: string;
  quantity: string;
  displayUnit: DisplayUnit;
  basisQuantity: number;
  basisUnit: NutritionUnit;
  calories: number;
  proteinG: number;
  carbohydratesG: number;
  fatG: number;
  confidence?: "low" | "medium" | "high";
  notes?: string;
};

const fieldClass =
  "min-h-11 w-full rounded-xl border border-blue-100 bg-white px-3 text-sm text-midnight outline-none focus:border-electric focus:ring-4 focus:ring-electric/10";
function compatibleUnits(unit: NutritionUnit): DisplayUnit[] {
  if (unit === "g") return ["g", "oz", "lb"];
  if (unit === "ml") return ["ml", "fl oz"];
  return ["serving"];
}

function convertInputUnit(
  quantity: string,
  from: DisplayUnit,
  to: DisplayUnit,
) {
  const parsed = Number(quantity);
  if (!Number.isFinite(parsed)) return quantity;
  return String(convertEstimateQuantity(parsed, from, to));
}

function itemTotals(item: ReviewItem) {
  const quantity = Number(item.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0) return null;
  return calculateEstimatedMealItem(
    {
      calories: item.calories,
      proteinG: item.proteinG,
      carbohydratesG: item.carbohydratesG,
      fatG: item.fatG,
    },
    quantity,
    item.displayUnit,
    item.basisQuantity,
    item.basisUnit,
  );
}

function formatValue(value: number) {
  return roundNutritionForDisplay(value).toLocaleString("en-US");
}

export function AiMealComposer({
  localDate,
  onSearchVerifiedFood,
}: {
  localDate: string;
  onSearchVerifiedFood: (name: string) => void;
}) {
  const router = useRouter();
  const [description, setDescription] = useState("");
  const [mealType, setMealType] = useState<MealType>("breakfast");
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [analysisError, setAnalysisError] = useState("");
  const [inputError, setInputError] = useState("");
  const [success, setSuccess] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, startTransition] = useTransition();
  const [showManual, setShowManual] = useState(false);
  const [manualName, setManualName] = useState("");
  const [manualQuantity, setManualQuantity] = useState("1");
  const [manualUnit, setManualUnit] = useState<NutritionUnit>("serving");
  const [manualNutrients, setManualNutrients] = useState({
    calories: "",
    proteinG: "",
    carbohydratesG: "",
    fatG: "",
  });
  const analysisController = useRef<AbortController | null>(null);

  useEffect(() => () => analysisController.current?.abort(), []);

  const totals = useMemo(
    () =>
      items.reduce(
        (sum, item) => {
          const current = itemTotals(item);
          if (!current) return sum;
          return {
            calories: sum.calories + (current.calories ?? 0),
            proteinG: sum.proteinG + (current.proteinG ?? 0),
            carbohydratesG:
              sum.carbohydratesG + (current.carbohydratesG ?? 0),
            fatG: sum.fatG + (current.fatG ?? 0),
          };
        },
        { calories: 0, proteinG: 0, carbohydratesG: 0, fatG: 0 },
      ),
    [items],
  );

  async function analyzeMeal(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = description.trim();
    if (!text) {
      setInputError("Describe at least one food before analyzing.");
      return;
    }
    if (analysisController.current) return;

    setInputError("");
    setAnalysisError("");
    setSuccess("");
    setItems([]);
    setAnalyzing(true);
    const controller = new AbortController();
    analysisController.current = controller;
    try {
      const response = await fetch("/api/nutrition/interpret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: text }),
        signal: controller.signal,
      });
      const body: unknown = await response.json();
      const parsed = responseSchema.safeParse(body);
      if (!response.ok) {
        throw new Error(
          parsed.success && parsed.data.error
            ? parsed.data.error
            : "Meal interpretation failed. Try food search instead.",
        );
      }
      if (!parsed.success || !parsed.data.foods?.length) {
        throw new Error("No usable foods were identified. Try adding amounts or clearer food names.");
      }
      setItems(
        parsed.data.foods.map((food) => ({
          key: crypto.randomUUID(),
          kind: "ai",
          token: food.token,
          name: food.name,
          quantity: String(food.quantity),
          displayUnit: food.unit,
          basisQuantity: food.quantity,
          basisUnit: food.unit,
          calories: food.calories,
          proteinG: food.protein_g,
          carbohydratesG: food.carbohydrates_g,
          fatG: food.fat_g,
          confidence: food.confidence,
          notes: [
            food.quantity_assumed ? "Portion quantity was assumed." : "",
            food.preparation,
            food.uncertainty,
          ]
            .filter(Boolean)
            .join(" "),
        })),
      );
    } catch (error) {
      if (controller.signal.aborted) return;
      setAnalysisError(
        error instanceof Error ? error.message : "Meal interpretation failed.",
      );
    } finally {
      if (analysisController.current === controller) {
        analysisController.current = null;
      }
      if (!controller.signal.aborted) setAnalyzing(false);
    }
  }

  function updateItem(key: string, changes: Partial<ReviewItem>) {
    setItems((current) =>
      current.map((item) => (item.key === key ? { ...item, ...changes } : item)),
    );
  }

  function addManualItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (items.length >= 12) {
      setInputError("A meal can contain up to 12 items. Remove one before adding another.");
      return;
    }
    const quantity = Number(manualQuantity);
    const nutrients = Object.fromEntries(
      Object.entries(manualNutrients).map(([key, value]) => [key, Number(value)]),
    ) as Record<keyof typeof manualNutrients, number>;
    if (
      !manualName.trim() ||
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      quantity > 10000 ||
      Object.values(nutrients).some(
        (value) => !Number.isFinite(value) || value < 0 || value > 10000,
      )
    ) {
      setInputError("Enter a name, valid quantity, and non-negative nutrition values for this manual estimate.");
      return;
    }
    setInputError("");
    setItems((current) => [
      ...current,
      {
        key: crypto.randomUUID(),
        kind: "manual",
        name: manualName.trim(),
        quantity: String(quantity),
        displayUnit: manualUnit,
        basisQuantity: estimateQuantityToBasis(quantity, manualUnit, manualUnit),
        basisUnit: manualUnit,
        calories: nutrients.calories,
        proteinG: nutrients.proteinG,
        carbohydratesG: nutrients.carbohydratesG,
        fatG: nutrients.fatG,
        notes: "Nutrition entered by you; not database-verified.",
      },
    ]);
    setManualName("");
    setManualQuantity("1");
    setManualNutrients({
      calories: "",
      proteinG: "",
      carbohydratesG: "",
      fatG: "",
    });
    setShowManual(false);
  }

  function confirmMeal() {
    setInputError("");
    setSuccess("");
    startTransition(async () => {
      const result = await runNutritionActionSafely(() =>
        logEstimatedMeal({
          localDate,
          mealType,
          items: items.map((item) => {
            const quantity = Number(item.quantity);
            const canonicalQuantity = estimateQuantityToBasis(
              quantity,
              item.displayUnit,
              item.basisUnit,
            );
            if (item.kind === "ai") {
              return {
                kind: "ai" as const,
                token: item.token,
                name: item.name,
                quantity: canonicalQuantity,
                quantityUnit: item.basisUnit,
              };
            }
            const calculated = itemTotals(item);
            return {
              kind: "manual" as const,
              name: item.name,
              quantity: canonicalQuantity,
              quantityUnit: item.basisUnit,
              calories: calculated?.calories ?? item.calories,
              proteinG: calculated?.proteinG ?? item.proteinG,
              carbohydratesG:
                calculated?.carbohydratesG ?? item.carbohydratesG,
              fatG: calculated?.fatG ?? item.fatG,
            };
          }),
        }),
      );
      if (!result.ok) {
        setInputError(result.error);
        return;
      }
      setSuccess(`Meal saved for ${localDate}.`);
      setItems([]);
      setDescription("");
      router.refresh();
    });
  }

  return (
    <section
      aria-labelledby="ai-meal-heading"
      className="mb-7 rounded-3xl border border-electric/25 bg-white p-5 shadow-[0_12px_42px_-30px_rgba(38,139,255,0.65)] sm:p-7"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-ice text-electric">
          <Sparkles aria-hidden="true" size={20} />
        </span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-electric">
            AI-assisted · estimate only
          </p>
          <h2
            id="ai-meal-heading"
            className="mt-1 text-xl font-semibold text-midnight sm:text-2xl"
          >
            What did you eat today?
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Describe your meal naturally and ATHLEAT will estimate its calories
            and macronutrients. These are not verified nutrition facts or
            medical advice.
          </p>
        </div>
      </div>

      <form onSubmit={analyzeMeal} className="mt-5">
        <label htmlFor="meal-description" className="sr-only">
          Describe your meal
        </label>
        <textarea
          id="meal-description"
          rows={3}
          maxLength={1200}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          disabled={analyzing || saving}
          className={`${fieldClass} min-h-28 resize-y py-3`}
          placeholder="I ate 200g of white rice, 2 boiled eggs, and 100g of chicken breast."
        />
        <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label className="text-xs font-medium text-deep-ocean">
            Meal category
            <select
              value={mealType}
              onChange={(event) => setMealType(event.target.value as MealType)}
              disabled={analyzing || saving}
              className={`${fieldClass} mt-1`}
            >
              {mealOptions.map((meal) => (
                <option key={meal.value} value={meal.value}>
                  {meal.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={analyzing || saving}
            className="inline-flex min-h-11 items-center justify-center gap-2 self-end rounded-xl bg-electric px-5 text-sm font-semibold text-white outline-none hover:bg-blue-600 focus-visible:ring-4 focus-visible:ring-electric/20 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {analyzing ? (
              <LoaderCircle aria-hidden="true" size={17} className="animate-spin" />
            ) : (
              <Sparkles aria-hidden="true" size={17} />
            )}
            {analyzing ? "Analyzing…" : "Analyze meal"}
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Selected date: {localDate}
        </p>
      </form>

      {analyzing && (
        <p role="status" className="mt-3 text-sm text-slate-600">
          Interpreting foods and estimating portions…
        </p>
      )}
      {analysisError && (
        <p role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          {analysisError}
        </p>
      )}
      {inputError && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          {inputError}
        </p>
      )}
      {success && (
        <p role="status" className="mt-3 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-900">
          {success}
        </p>
      )}

      {items.length > 0 && (
        <fieldset
          disabled={saving}
          className="m-0 mt-5 min-w-0 rounded-2xl border border-blue-100 bg-cloud/70 p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-midnight">Review estimated meal</h3>
              <p className="mt-1 text-xs leading-5 text-slate-600">
                Review portions and amounts. Nothing is saved until you confirm.
                Source estimates are not database-verified.
              </p>
            </div>
            <span className="rounded-full bg-ice px-3 py-1 text-xs font-semibold capitalize text-deep-ocean">
              {mealOptions.find((meal) => meal.value === mealType)?.label} · {localDate}
            </span>
          </div>

          <ul className="mt-4 space-y-3">
            {items.map((item) => {
              const current = itemTotals(item);
              const units = compatibleUnits(item.basisUnit);
              return (
                <li key={item.key} className="rounded-xl border border-blue-100 bg-white p-3 sm:p-4">
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(150px,0.8fr)_auto] sm:items-end">
                    <label className="text-xs font-medium text-deep-ocean">
                      Food
                      <input
                        value={item.name}
                        maxLength={160}
                        onChange={(event) => updateItem(item.key, { name: event.target.value })}
                        className={`${fieldClass} mt-1`}
                      />
                    </label>
                    <div className="grid grid-cols-[minmax(0,1fr)_100px] gap-2">
                      <label className="text-xs font-medium text-deep-ocean">
                        Quantity
                        <input
                          type="number"
                          min="0.001"
                          max="10000"
                          step="any"
                          value={item.quantity}
                          onChange={(event) => updateItem(item.key, { quantity: event.target.value })}
                          className={`${fieldClass} mt-1`}
                        />
                      </label>
                      <label className="text-xs font-medium text-deep-ocean">
                        Unit
                        <select
                          value={item.displayUnit}
                          onChange={(event) => {
                            const nextUnit = event.target.value as DisplayUnit;
                            updateItem(item.key, {
                              quantity: convertInputUnit(
                                item.quantity,
                                item.displayUnit,
                                nextUnit,
                              ),
                              displayUnit: nextUnit,
                            });
                          }}
                          className={`${fieldClass} mt-1`}
                        >
                          {units.map((unit) => (
                            <option key={unit} value={unit}>{unit}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        aria-label={`Search verified food data for ${item.name}`}
                        onClick={() => onSearchVerifiedFood(item.name)}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-blue-100 px-3 text-sm font-semibold text-deep-ocean hover:border-electric"
                      >
                        <Search aria-hidden="true" size={16} />
                        <span className="sm:sr-only">Search verified data</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => setItems((currentItems) => currentItems.filter((row) => row.key !== item.key))}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-blue-100 px-3 text-sm font-semibold text-deep-ocean hover:border-red-300 hover:text-destructive"
                      >
                        <Trash2 aria-hidden="true" size={16} />
                        <span className="sm:sr-only">Remove</span>
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <p className={`font-semibold ${item.confidence === "low" ? "text-amber-800" : "text-deep-ocean"}`}>
                      {item.kind === "ai" ? `AI estimate · ${item.confidence} confidence` : "User-entered estimate"}
                    </p>
                    <p className="text-slate-600">
                      {formatValue(current?.calories ?? 0)} kcal · P {formatValue(current?.proteinG ?? 0)} g · C {formatValue(current?.carbohydratesG ?? 0)} g · F {formatValue(current?.fatG ?? 0)} g
                    </p>
                  </div>
                  {item.notes && (
                    <p className="mt-1 text-xs leading-5 text-slate-600">{item.notes}</p>
                  )}
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            disabled={items.length >= 12}
            onClick={() => setShowManual((shown) => !shown)}
            className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-electric hover:bg-ice/60 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus aria-hidden="true" size={16} />
            Add manually estimated food
          </button>

          {showManual && (
            <form onSubmit={addManualItem} className="mt-3 rounded-xl border border-blue-100 bg-white p-4">
              <h4 className="font-semibold text-midnight">Add an estimate yourself</h4>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label className="text-xs font-medium text-deep-ocean">
                  Food name
                  <input value={manualName} onChange={(event) => setManualName(event.target.value)} className={`${fieldClass} mt-1`} maxLength={160} required />
                </label>
                <label className="text-xs font-medium text-deep-ocean">
                  Quantity
                  <input type="number" min="0.001" max="10000" step="any" value={manualQuantity} onChange={(event) => setManualQuantity(event.target.value)} className={`${fieldClass} mt-1`} required />
                </label>
                <label className="text-xs font-medium text-deep-ocean">
                  Unit
                  <select value={manualUnit} onChange={(event) => setManualUnit(event.target.value as NutritionUnit)} className={`${fieldClass} mt-1`}>
                    <option value="serving">serving</option>
                    <option value="g">g</option>
                    <option value="ml">ml</option>
                  </select>
                </label>
                {([
                  ["calories", "Calories (kcal)"],
                  ["proteinG", "Protein (g)"],
                  ["carbohydratesG", "Carbohydrates (g)"],
                  ["fatG", "Fat (g)"],
                ] as const).map(([key, label]) => (
                  <label key={key} className="text-xs font-medium text-deep-ocean">
                    {label}
                    <input type="number" min="0" max="10000" step="any" value={manualNutrients[key]} onChange={(event) => setManualNutrients((current) => ({ ...current, [key]: event.target.value }))} className={`${fieldClass} mt-1`} required />
                  </label>
                ))}
              </div>
              <button type="submit" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-blue-100 px-4 text-sm font-semibold text-deep-ocean hover:border-electric">
                <Plus aria-hidden="true" size={16} />
                Add to review
              </button>
            </form>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-blue-100 pt-4">
            <p className="text-sm font-semibold text-midnight">
              Meal total · {formatValue(totals.calories)} kcal · Protein {formatValue(totals.proteinG)} g · Carbs {formatValue(totals.carbohydratesG)} g · Fat {formatValue(totals.fatG)} g
            </p>
            <button
              type="button"
              onClick={confirmMeal}
              disabled={saving || items.some((item) => !item.name.trim() || !itemTotals(item))}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-electric px-5 text-sm font-semibold text-white outline-none hover:bg-blue-600 focus-visible:ring-4 focus-visible:ring-electric/20 disabled:cursor-not-allowed disabled:opacity-55"
            >
              {saving ? <LoaderCircle aria-hidden="true" size={17} className="animate-spin" /> : <Check aria-hidden="true" size={17} />}
              {saving ? "Saving…" : "Confirm and Log Meal"}
            </button>
          </div>
        </fieldset>
      )}
    </section>
  );
}
