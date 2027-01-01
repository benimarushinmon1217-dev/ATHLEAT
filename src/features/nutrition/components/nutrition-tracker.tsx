"use client";

import { ArrowDown, Plus, Search, Trash2, Utensils } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { z } from "zod";

import {
  calculateNutrientsForQuantity,
  getRemainingCalories,
  roundNutritionForDisplay,
  type NutritionTotals,
} from "@/domain/nutrition/calculations";
import { addCalendarDays } from "@/lib/dates/local-date";
import type {
  CustomFood,
  DailyTargetValues,
  FoodLog,
  FoodReference,
  MealType,
} from "@/domain/nutrition/types";
import {
  createCustomFood,
  deleteFoodLog,
  logFood,
  updateFoodLog,
  updateCustomFood,
} from "@/features/nutrition/actions";
import {
  customFoodSchema,
} from "@/features/nutrition/schemas";
import { AiMealComposer } from "@/features/nutrition/components/ai-meal-composer";
import { BarcodeCamera } from "@/features/nutrition/components/barcode-camera";
import { productBarcodePattern } from "@/features/nutrition/barcode-scanner";
import { rankFoodResults, type DiscoveryFood } from "@/features/nutrition/food-discovery";
import { FoodDescriptionSearch } from "@/features/nutrition/components/food-description-search";
import { FavoriteFoods } from "@/features/nutrition/components/favorite-foods";
import { removeFavoriteFood, saveFavoriteFood } from "@/features/nutrition/favorite-food-actions";
import type { FavoriteFood } from "@/features/nutrition/favorite-foods-data";
import { runNutritionActionSafely } from "@/features/nutrition/nutrition-action-safety";
import { MealPlanner } from "@/features/nutrition/components/meal-planner";
import { firstMealPlanDate } from "@/features/nutrition/meal-plan-week";
import type { PlannedMeal } from "@/features/nutrition/meal-plans-data";
import { summarizeNutritionForDisplay } from "@/features/nutrition/nutrition-display-totals";
import type { DescribedFood } from "@/features/nutrition/food-description";
import { SavedMeals } from "@/features/nutrition/components/saved-meals";
import type { SavedMeal } from "@/domain/nutrition/saved-meal";
import { toProviderWarnings, type ProviderWarning } from "@/features/nutrition/provider-warnings";

const foodReferenceSchema = z.object({
  provider: z.enum(["usda", "open_food_facts", "local"]),
  providerId: z.string(),
  name: z.string(),
  brand: z.string().nullable(),
  dataType: z.string().nullable(),
  barcode: z.string().nullable(),
  imageUrl: z.string().url().nullable(),
  servingDescription: z.string(),
  servingSize: z.number().nullable(),
  servingUnit: z.enum(["g", "ml", "piece"]).nullable(),
  nutrientBasis: z.enum(["per_100g", "per_100ml", "per_serving"]),
  basisQuantity: z.number().positive(),
  basisUnit: z.enum(["g", "ml", "serving"]),
  nutrients: z.object({
    calories: z.number().nonnegative().nullable(),
    proteinG: z.number().nonnegative().nullable(),
    carbohydratesG: z.number().nonnegative().nullable(),
    fatG: z.number().nonnegative().nullable(),
  }),
  attribution: z.string(),
});

const searchResponseSchema = z.object({
  results: z.array(foodReferenceSchema),
  errors: z
    .object({
      usda: z.string().optional(),
      open_food_facts: z.string().optional(),
    })
    .optional(),
});

const apiErrorSchema = z.object({ error: z.string() });
const meals: { value: MealType; label: string }[] = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
];

function fieldClass() {
  return "min-h-11 min-w-0 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring";
}

function formatNutrient(value: number | null, unit: string) {
  return value === null ? "Unavailable" : `${roundNutritionForDisplay(value)} ${unit}`;
}

function formatCalories(value: number | null) {
  return value === null ? "Unavailable" : `${roundNutritionForDisplay(value, 0)} kcal`;
}

function FoodThumbnail({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        aria-hidden="true"
        className="grid size-13 shrink-0 place-items-center rounded-lg border border-blue-50 bg-ice text-muted-foreground"
      >
        <Utensils size={18} />
      </span>
    );
  }

  return (
    <Image
      src={src}
      alt=""
      width={52}
      height={52}
      unoptimized
      onError={() => setFailed(true)}
      className="size-13 shrink-0 rounded-lg border border-blue-50 object-cover"
    />
  );
}

function sourceLabel(source: FoodReference["provider"]) {
  if (source === "local") return "Home-cooked reference";
  return source === "usda" ? "USDA FoodData Central" : "Open Food Facts";
}

function normalizeFoodReference(
  food: z.infer<typeof foodReferenceSchema>,
): FoodReference {
  return food;
}

export function NutritionTracker({
  localDate,
  today,
  timezone,
  targets,
  initialLogs,
  customFoods,
  savedMeals,
  savedMealsAvailable,
  recentFoods,
  frequentFoods,
  discoveryAvailable,
  favoriteFoods,
  favoritesAvailable,
  plannedMeals,
  planDate,
  mealPlansAvailable,
  planWeek,
  plannedDayConsumed,
  plannedDayConsumptionUnavailable,
}: {
  localDate: string;
  today: string;
  timezone: string;
  targets: DailyTargetValues | null;
  initialLogs: FoodLog[];
  customFoods: CustomFood[];
  savedMeals: SavedMeal[];
  savedMealsAvailable: boolean;
  recentFoods: DiscoveryFood[];
  frequentFoods: DiscoveryFood[];
  discoveryAvailable: boolean;
  favoriteFoods: FavoriteFood[];
  favoritesAvailable: boolean;
  plannedMeals: PlannedMeal[];
  planDate: string;
  mealPlansAvailable: boolean;
  planWeek: Array<{ date: string; count: number }> | null;
  plannedDayConsumed: NutritionTotals | null;
  plannedDayConsumptionUnavailable: boolean;
}) {
  const router = useRouter();
  const logs = initialLogs;
  const [results, setResults] = useState<FoodReference[]>([]);
  const [providerErrors, setProviderErrors] = useState<ProviderWarning[]>([]);
  const [packagedSearchAttempted, setPackagedSearchAttempted] = useState(false);
  const [selectedFood, setSelectedFood] = useState<FoodReference | null>(null);
  const [selectedCustomFood, setSelectedCustomFood] = useState<CustomFood | null>(
    null,
  );
  const [customFoodToEdit, setCustomFoodToEdit] = useState<CustomFood | null>(null);
  const [query, setQuery] = useState("");
  const [quantity, setQuantity] = useState("100");
  const [mealType, setMealType] = useState<MealType>("breakfast");
  const [barcode, setBarcode] = useState("");
  const [describedFood, setDescribedFood] = useState<DescribedFood | null>(null);
  const [searchPending, setSearchPending] = useState(false);
  const [detailPending, setDetailPending] = useState(false);
  const [feedback, setFeedback] = useState<{
    message: string;
    role: "status" | "alert";
  } | null>(null);
  const [isPending, startTransition] = useTransition();
  const requestId = useRef(0);
  const detailRequestId = useRef(0);
  const activeSearch = useRef<AbortController | null>(null);
  const foodToolsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => () => activeSearch.current?.abort(), []);

  useEffect(() => {
    function openBarcodeTools() {
      if (window.location.hash === "#food-barcode" && foodToolsRef.current) {
        foodToolsRef.current.open = true;
      }
    }

    openBarcodeTools();
    window.addEventListener("hashchange", openBarcodeTools);
    return () => window.removeEventListener("hashchange", openBarcodeTools);
  }, []);

  const totals = useMemo(() => summarizeNutritionForDisplay(logs), [logs]);
  const quickFoods = Array.from(
    new Map(
      [...recentFoods, ...frequentFoods].map((food) => [
        `${food.provider}:${food.id}`,
        food,
      ]),
    ).values(),
  ).slice(0, 6);
  const remaining = totals.daily.incomplete.calories
    ? null
    : getRemainingCalories(totals.daily.values.calories ?? 0, targets);
  const selectedDetails = useMemo(
    () =>
      selectedFood
        ? {
            id: selectedFood.providerId,
            provider: selectedFood.provider,
            name: selectedFood.name,
            brand: selectedFood.brand,
            servingDescription: selectedFood.servingDescription,
            servingSize: selectedFood.servingSize,
            servingUnit: selectedFood.servingUnit,
            basisQuantity: selectedFood.basisQuantity,
            basisUnit: selectedFood.basisUnit,
            nutrients: selectedFood.nutrients,
            attribution: selectedFood.attribution,
          }
        : selectedCustomFood
          ? {
              id: selectedCustomFood.id,
              provider: "custom" as const,
              name: selectedCustomFood.name,
              brand: selectedCustomFood.brand,
              servingDescription: selectedCustomFood.serving_description,
              servingSize: selectedCustomFood.serving_size,
              servingUnit: selectedCustomFood.serving_unit,
              basisQuantity: 1,
              basisUnit: "serving" as const,
              nutrients: {
                calories: selectedCustomFood.calories,
                proteinG: selectedCustomFood.protein_g,
                carbohydratesG: selectedCustomFood.carbohydrates_g,
                fatG: selectedCustomFood.fat_g,
              },
              attribution: selectedCustomFood.source_attribution,
            }
          : null,
    [selectedCustomFood, selectedFood],
  );
  const selectedPreview = useMemo(() => {
    if (!selectedDetails) return null;
    const enteredQuantity = Number(quantity);
    if (
      !Number.isFinite(enteredQuantity) ||
      enteredQuantity <= 0 ||
      enteredQuantity > 10000
    ) {
      return null;
    }
    return calculateNutrientsForQuantity(
      selectedDetails.nutrients,
      enteredQuantity,
      selectedDetails.basisQuantity,
      selectedDetails.basisUnit,
      selectedDetails.basisUnit,
    );
  }, [quantity, selectedDetails]);

  const searchFoods = useCallback(async (
    searchTerm: string,
    provider: "all" | "open_food_facts" = "all",
    preserveLocalResults = false,
  ) => {
    detailRequestId.current += 1;
    setDetailPending(false);
    activeSearch.current?.abort();
    const currentRequest = ++requestId.current;
    if (searchTerm.trim().length < 2) {
      if (!preserveLocalResults) setResults([]);
      setProviderErrors([]);
      setSearchPending(false);
      return;
    }

    setSelectedFood(null);
    setSelectedCustomFood(null);
    const controller = new AbortController();
    activeSearch.current = controller;
    if (!preserveLocalResults) {
      setResults([]);
      setPackagedSearchAttempted(false);
    }
    setProviderErrors([]);
    setSearchPending(true);
    setFeedback(null);
    try {
      const params = new URLSearchParams({
        q: searchTerm,
        provider,
      });
      const response = await fetch(`/api/nutrition/search?${params}`, {
        signal: controller.signal,
      });
      const body: unknown = await response.json();
      if (currentRequest !== requestId.current) return;
      if (!response.ok) {
        const error = apiErrorSchema.safeParse(body);
        throw new Error(
          error.success ? error.data.error : "Food search failed.",
        );
      }
      const parsed = searchResponseSchema.safeParse(body);
      if (!parsed.success) throw new Error("Food search returned invalid data.");
      const matches = parsed.data.results.map(normalizeFoodReference);
      setResults((previous) => rankFoodResults(
        preserveLocalResults
          ? [...previous.filter((food) => food.provider === "local"), ...matches]
          : matches,
        searchTerm,
        [...recentFoods, ...frequentFoods],
        favoriteFoods,
      ));
      const warnings = toProviderWarnings(parsed.data.errors);
      setProviderErrors(warnings);
      if (preserveLocalResults && warnings.length > 0) {
        setPackagedSearchAttempted(false);
      }
      if (parsed.data.results.length === 0) {
        setFeedback({
          message: warnings.length > 0
            ? preserveLocalResults
              ? "Packaged food search is unavailable right now. Your home-cooked reference is still available."
              : "Search could not check all providers. Try again or use a custom food."
            : preserveLocalResults
              ? "No packaged matches found. Your home-cooked reference is still available."
              : "No foods with usable nutrition data matched your search.",
          role: "status",
        });
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (currentRequest === requestId.current) {
        if (preserveLocalResults) {
          setPackagedSearchAttempted(false);
          setResults((previous) => previous.filter((food) => food.provider === "local"));
        } else {
          setResults([]);
        }
        setProviderErrors([]);
        setFeedback({
          message: error instanceof Error ? error.message : "Food search failed.",
          role: "alert",
        });
      }
    } finally {
      if (activeSearch.current === controller) activeSearch.current = null;
      if (!controller.signal.aborted && currentRequest === requestId.current) setSearchPending(false);
    }
  }, [favoriteFoods, frequentFoods, recentFoods]);

  async function lookupBarcode(input: string) {
    const code = input.trim();
    if (!productBarcodePattern.test(code)) {
      setFeedback({ message: "Enter a product barcode containing 8 to 14 digits.", role: "alert" });
      return;
    }
    setSelectedFood(null);
    setSelectedCustomFood(null);
    detailRequestId.current += 1;
    setDetailPending(false);
    setSearchPending(true);
    setDescribedFood(null);
    setFeedback(null);
    setResults([]);
    setProviderErrors([]);
    activeSearch.current?.abort();
    const controller = new AbortController();
    activeSearch.current = controller;
    const currentRequest = ++requestId.current;
    try {
      const response = await fetch(
        `/api/nutrition/barcode?code=${encodeURIComponent(code)}`,
        { signal: controller.signal },
      );
      const body: unknown = await response.json();
      if (currentRequest !== requestId.current) return;
      if (!response.ok) {
        const parsed = apiErrorSchema.safeParse(body);
        throw new Error(parsed.success ? parsed.data.error : "Barcode lookup failed.");
      }
      const parsed = foodReferenceSchema.safeParse(body);
      if (!parsed.success) throw new Error("Barcode lookup returned invalid data.");
      setResults([normalizeFoodReference(parsed.data)]);
    } catch (error) {
      if (!controller.signal.aborted && currentRequest === requestId.current) {
        setFeedback({
          message: error instanceof Error ? error.message : "Barcode lookup failed.",
          role: "alert",
        });
      }
    } finally {
      if (activeSearch.current === controller) activeSearch.current = null;
      if (!controller.signal.aborted && currentRequest === requestId.current) setSearchPending(false);
    }
  }

  async function selectFood(
    food: Pick<FoodReference, "provider" | "providerId">,
    previous?: Pick<DiscoveryFood, "quantity" | "unit">,
  ) {
    const currentRequest = ++detailRequestId.current;
    setDetailPending(true);
    setFeedback(null);
    setSelectedFood(null);
    setSelectedCustomFood(null);
    try {
      const response = await fetch(
        `/api/nutrition/foods/${food.provider}/${encodeURIComponent(food.providerId)}`,
      );
      const body: unknown = await response.json();
      if (currentRequest !== detailRequestId.current) return;
      if (!response.ok) {
        const parsed = apiErrorSchema.safeParse(body);
        throw new Error(parsed.success ? parsed.data.error : "Food details failed.");
      }
      const parsed = foodReferenceSchema.safeParse(body);
      if (!parsed.success) throw new Error("Food details returned invalid data.");
      const detail = normalizeFoodReference(parsed.data);
      setSelectedFood(detail);
      if (previous && previous.unit !== detail.basisUnit) {
        setFeedback({
          message: "The food uses a different quantity unit. Review the serving before logging.",
          role: "status",
        });
      }
      setQuantity(
        previous?.unit === detail.basisUnit
          ? String(previous.quantity)
          : detail.basisUnit === "serving"
          ? "1"
          : detail.servingSize && detail.servingUnit === detail.basisUnit
            ? String(detail.servingSize)
            : String(detail.basisQuantity),
      );
    } catch (error) {
      if (currentRequest === detailRequestId.current) {
        setFeedback({
          message: error instanceof Error ? error.message : "Food details could not load.",
          role: "alert",
        });
      }
    } finally {
      if (currentRequest === detailRequestId.current) setDetailPending(false);
    }
  }

  function chooseCustomFood(food: CustomFood, previousQuantity = 1) {
    detailRequestId.current += 1;
    setDetailPending(false);
    setSelectedFood(null);
    setSelectedCustomFood(food);
    setQuantity(String(previousQuantity));
    setFeedback(null);
  }

  function selectDiscoveredFood(food: Pick<FavoriteFood, "provider" | "id" | "name" | "quantity" | "unit">) {
    if (food.provider === "custom") {
      const current = customFoods.find(({ id }) => id === food.id);
      if (current) chooseCustomFood(current, food.quantity);
      else setFeedback({ message: "That custom food is no longer available.", role: "alert" });
      return;
    }
    if (food.provider === "usda") {
      setFeedback({
        message: "USDA-backed food details are disabled in this Philippines-only setup.",
        role: "alert",
      });
      return;
    }
    void selectFood({ provider: food.provider, providerId: food.id }, food);
  }

  function favoriteSelectedFood() {
    if (!selectedDetails) return;
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await saveFavoriteFood({
          provider: selectedDetails.provider,
          id: selectedDetails.id,
          name: selectedDetails.name,
          quantity: Number(quantity),
          unit: selectedDetails.basisUnit,
          expectedUpdatedAt: favoriteFoods.find((food) =>
            food.provider === selectedDetails.provider && food.id === selectedDetails.id)?.updatedAt ?? null,
        });
        setFeedback(result.ok
          ? { message: "Favorite portion saved.", role: "status" }
          : { message: result.error, role: "alert" });
      } catch {
        setFeedback({ message: "Favorite could not be saved. Try again.", role: "alert" });
      }
    });
  }

  function removeFavorite(food: FavoriteFood) {
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await removeFavoriteFood(food);
        setFeedback(result.ok
          ? { message: "Favorite removed.", role: "status" }
          : { message: result.error, role: "alert" });
      } catch {
        setFeedback({ message: "Favorite could not be removed. Try again.", role: "alert" });
      }
    });
  }

  const selectedFavorite = favoriteFoods.find((food) =>
    food.provider === selectedDetails?.provider && food.id === selectedDetails.id);
  const selectedIsFavorite = Boolean(selectedFavorite);

  function searchDescribedFood(food: DescribedFood) {
    setDescribedFood(food);
    setQuery(food.foodName.trim());
    void searchFoods(food.foodName.trim());
  }

  function submitFoodLog(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedDetails) return;
    setFeedback(null);
    startTransition(async () => {
      const result = await runNutritionActionSafely(() =>
        logFood({
          provider: selectedDetails.provider,
          providerId: selectedDetails.id,
          quantity,
          quantityUnit: selectedDetails.basisUnit,
          mealType,
          localDate,
        }),
      );
      if (!result.ok) {
        setFeedback({ message: result.error, role: "alert" });
        return;
      }
      setSelectedFood(null);
      setSelectedCustomFood(null);
      setFeedback({ message: "Food added to your meal.", role: "status" });
      router.refresh();
    });
  }

  function submitCustomFood(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const formData = new FormData(formElement);
    const values = Object.fromEntries(formData.entries());
    const parsed = customFoodSchema.safeParse(values);
    if (!parsed.success) {
      setFeedback({
        message: parsed.error.issues[0]?.message ?? "Review the custom food.",
        role: "alert",
      });
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const result = await runNutritionActionSafely(() =>
        customFoodToEdit
          ? updateCustomFood(customFoodToEdit.id, customFoodToEdit.updated_at, values)
          : createCustomFood(values),
      );
      if (!result.ok) {
        setFeedback({ message: result.error, role: "alert" });
        return;
      }
      setFeedback({ message: "Custom food saved. Refreshing your food list…", role: "status" });
      if (customFoodToEdit && customFoodToEdit.id === selectedCustomFood?.id) {
        setSelectedCustomFood(null);
      }
      setCustomFoodToEdit(null);
      formElement.reset();
      router.refresh();
    });
  }

  function saveEdit(
    id: string,
    updatedAt: string,
    nextQuantity: string,
    nextMealType: MealType,
  ): Promise<boolean> {
    setFeedback(null);
    return new Promise((resolve) => {
      startTransition(async () => {
        try {
          const result = await runNutritionActionSafely(() =>
            updateFoodLog({
              id,
              updatedAt,
              quantity: nextQuantity,
              mealType: nextMealType,
            }),
          );
          if (!result.ok) {
            setFeedback({ message: result.error, role: "alert" });
            resolve(false);
            return;
          }
          router.refresh();
          resolve(true);
        } catch {
          setFeedback({
            message: "The update could not be confirmed. Refresh to check whether it was saved.",
            role: "alert",
          });
          resolve(false);
        }
      });
    });
  }

  function removeLog(id: string, updatedAt: string) {
    if (!window.confirm("Delete this food from your meal history?")) return;
    setFeedback(null);
    startTransition(async () => {
      const result = await runNutritionActionSafely(() => deleteFoodLog({ id, updatedAt }));
      if (!result.ok) {
        setFeedback({ message: result.error, role: "alert" });
        return;
      }
      router.refresh();
    });
  }

  function historyLink(date: string) {
    return `/nutrition?${new URLSearchParams({ date, planDate })}`;
  }

  return (
    <div className="app-page-enter mx-auto w-full max-w-6xl px-4 pb-12 pt-7 sm:px-7 sm:pt-10 lg:px-10 lg:pt-12">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Food tracker
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            <time dateTime={localDate}>{localDate}</time> · {timezone}
          </p>
        </div>
      </header>

      <nav
        aria-label="Nutrition date navigation"
        className="app-panel mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4 text-card-foreground"
      >
        {localDate > firstMealPlanDate && <Link
          href={historyLink(addCalendarDays(localDate, -1))}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted"
        >
          <ArrowDown aria-hidden="true" size={16} className="rotate-90" />
          Previous day
        </Link>}
        <form action="/nutrition" method="get" className="flex min-w-0 flex-wrap items-end gap-2">
          <input type="hidden" name="planDate" value={planDate} />
          <label className="min-w-0 text-xs font-medium">
            View date
            <input
              type="date"
              name="date"
              key={localDate}
              defaultValue={localDate}
              min={firstMealPlanDate}
              max={today}
              required
              className={`${fieldClass()} mt-1`}
            />
          </label>
          <button
            type="submit"
            className="min-h-11 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted"
          >
            Go
          </button>
        </form>
        {localDate < today ? (
          <Link
            href={historyLink(addCalendarDays(localDate, 1))}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted"
          >
            Next day
            <ArrowDown aria-hidden="true" size={16} className="-rotate-90" />
          </Link>
        ) : (
          <span className="inline-flex min-h-11 items-center px-2 text-sm text-muted-foreground">
            Today
          </span>
        )}
      </nav>
      {localDate < today && (
        <p
          role="status"
          className="mb-6 rounded-xl border border-blue-100 bg-ice/50 p-3 text-sm text-deep-ocean"
        >
          New food entries will be logged for {localDate}.
        </p>
      )}

      <section
        aria-labelledby="daily-summary-heading"
        className="rounded-3xl bg-midnight p-5 text-white shadow-[0_24px_70px_-35px_rgba(11,20,36,0.65)] sm:p-7"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-sky">
              {localDate === today ? "Today’s nutrition" : `Nutrition for ${localDate}`}
            </p>
            <h2 id="daily-summary-heading" className="mt-1 text-xl font-semibold">
              {totals.daily.values.calories === null ? "Calories unavailable" : totals.daily.incomplete.calories
                ? "Known calories"
                : "Calories"}
            </h2>
          </div>
          <p className="text-sm text-blue-100/75">
            {totals.daily.incomplete.calories
                ? "Remaining calories unavailable: food data is incomplete"
                : targets
                  ? `${formatCalories(remaining)} remaining`
                  : "Set a daily target in profile"}
          </p>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryCard
            label="Calories"
            consumed={totals.daily.values.calories}
            target={targets?.calories ?? null}
            unit="kcal"
            incomplete={totals.daily.incomplete.calories}
            prominent
          />
          <SummaryCard
            label="Protein"
            consumed={totals.daily.values.proteinG}
            target={targets?.protein_g ?? null}
            unit="g"
            incomplete={totals.daily.incomplete.proteinG}
          />
          <SummaryCard
            label="Carbohydrates"
            consumed={totals.daily.values.carbohydratesG}
            target={targets?.carbohydrates_g ?? null}
            unit="g"
            incomplete={totals.daily.incomplete.carbohydratesG}
          />
          <SummaryCard
            label="Fat"
            consumed={totals.daily.values.fatG}
            target={targets?.fat_g ?? null}
            unit="g"
            incomplete={totals.daily.incomplete.fatG}
          />
        </div>
        {Object.values(totals.daily.incomplete).some(Boolean) && (
          <p className="mt-3 text-xs leading-5 text-blue-100/75">
            Some foods have incomplete provider data. Totals include only
            available values and are marked as partial.
          </p>
        )}
      </section>

      <details className="app-panel mb-5 rounded-2xl border border-border bg-card px-4 text-card-foreground">
        <summary className="min-h-12 cursor-pointer py-3 font-semibold">
          Estimate a meal from a description
        </summary>
        <AiMealComposer
          localDate={localDate}
          onSearchVerifiedFood={(name) => {
            setQuery(name);
            void searchFoods(name);
          }}
        />
      </details>

      <div className="mt-7 grid gap-6 md:grid-cols-2">
        <section
          aria-labelledby="food-search-heading"
          className="app-panel rounded-2xl border border-blue-100 bg-white p-5 sm:p-6"
        >
          <div className="mb-4">
            <h2 id="food-search-heading" className="scroll-mt-4 text-xl font-semibold text-card-foreground">
              Search for food
            </h2>
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setDescribedFood(null);
              void searchFoods(query.trim());
            }}
            className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"
          >
            <label className="sr-only" htmlFor="food-search">
              Food name
            </label>
            <input
              id="food-search"
              value={query}
              disabled={isPending}
              onChange={(event) => {
                setQuery(event.target.value);
                setDescribedFood(null);
                setPackagedSearchAttempted(false);
                detailRequestId.current += 1;
                setDetailPending(false);
                activeSearch.current?.abort();
                requestId.current += 1;
                setSearchPending(false);
                setResults([]);
                setProviderErrors([]);
                setFeedback(null);
              }}
              className={fieldClass()}
              placeholder="Try “rolled oats”"
              autoComplete="off"
            />
            <button
              type="submit"
              disabled={isPending || searchPending}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-electric px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
            >
              <Search aria-hidden="true" size={16} />
              Search
            </button>
          </form>
          {describedFood && customFoods.filter(({ name }) =>
            name.toLowerCase().includes(describedFood.foodName.trim().toLowerCase())
          ).slice(0, 5).map((food) => (
            <button
              key={food.id}
              type="button"
              disabled={isPending}
              className="mt-2 min-h-11 rounded-lg border border-border px-3 text-sm"
              onClick={() => chooseCustomFood(food,
                describedFood.unit === "serving" ? describedFood.quantity ?? 1 : 1
              )}
            >
              Use custom food: {food.name}
            </button>
          ))}

          <FavoriteFoods
            foods={favoriteFoods}
            available={favoritesAvailable}
            disabled={isPending || detailPending}
            onSelect={selectDiscoveredFood}
            onRemove={removeFavorite}
          />

          <section className="mt-4 border-t border-border pt-4" aria-labelledby="food-discovery">
            <h3 id="food-discovery" className="font-semibold text-foreground">Log again</h3>
            {quickFoods.length ? (
              <ul className="mt-2 flex flex-wrap gap-2">
                {quickFoods.map((food) => (
                  <li key={`${food.provider}:${food.id}`}>
                    <button
                      type="button"
                      onClick={() => selectDiscoveredFood(food)}
                      disabled={isPending || detailPending || (food.provider === "custom" && !customFoods.some(({ id }) => id === food.id))}
                      className="min-h-11 rounded-lg border border-border px-3 text-sm text-foreground disabled:opacity-60"
                    >
                      {food.name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p role={discoveryAvailable ? undefined : "alert"} className="mt-1 text-sm text-muted-foreground">
                {discoveryAvailable ? "Foods you log will appear here." : "Recent foods are temporarily unavailable."}
              </p>
            )}
          </section>

          <details
            ref={foodToolsRef}
            className="mt-4 rounded-xl border border-border px-3"
          >
            <summary className="min-h-11 cursor-pointer py-2 font-medium text-foreground">
              More ways to add food
            </summary>
            <FoodDescriptionSearch onSearch={searchDescribedFood} disabled={isPending} />
            <form
              id="barcode-tools"
              onSubmit={(event) => {
                event.preventDefault();
                void lookupBarcode(barcode);
              }}
              className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3"
            >
              <label className="sr-only" htmlFor="food-barcode">
                Product barcode
              </label>
              <input
                id="food-barcode"
                inputMode="numeric"
                value={barcode}
                disabled={isPending}
                onChange={(event) => setBarcode(event.target.value)}
                className={`${fieldClass()} min-w-0 flex-1`}
                placeholder="Enter a product barcode"
              />
              <button
                type="submit"
                disabled={isPending || searchPending}
                className="min-h-11 rounded-xl border border-blue-100 px-4 text-sm font-semibold text-deep-ocean hover:border-electric disabled:opacity-60"
              >
                Look up
              </button>
            </form>
            <BarcodeCamera
              disabled={isPending || searchPending}
              onBarcode={(code) => {
                setBarcode(code);
                void lookupBarcode(code);
              }}
            />
          </details>

          {searchPending && (
            <p role="status" className="mt-4 text-sm text-slate-600">
              Searching food providers…
            </p>
          )}
          {providerErrors.map(({ provider, message }) => (
            <p
              key={provider}
              role="status"
              className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
            >
              {message}
            </p>
          ))}
          {feedback && (
            <p
              role={feedback.role}
              className="mt-4 rounded-xl border border-blue-100 bg-cloud p-3 text-sm text-deep-ocean"
            >
              {feedback.message}
            </p>
          )}
          {results.some((food) => food.provider === "local") &&
            !results.some((food) => food.provider === "open_food_facts") &&
            !packagedSearchAttempted && (
              <button
                type="button"
                disabled={isPending || searchPending}
                onClick={() => {
                  setPackagedSearchAttempted(true);
                  void searchFoods(query.trim(), "open_food_facts", true);
                }}
                className="mt-4 min-h-11 rounded-lg border border-border px-3 text-sm font-medium text-foreground hover:border-primary disabled:opacity-60"
              >
                Search packaged foods too
              </button>
            )}

          <ul className="mt-4 divide-y divide-blue-50">
            {results.map((food) => (
              <li
                key={`${food.provider}:${food.providerId}`}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {food.imageUrl && (
                    <FoodThumbnail key={food.imageUrl} src={food.imageUrl} />
                  )}
                  <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-midnight">
                    {food.name}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {food.brand ? `${food.brand} · ` : ""}
                    {sourceLabel(food.provider)} · {food.servingDescription}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {formatCalories(food.nutrients.calories)}
                    {" · "}P {formatNutrient(food.nutrients.proteinG, "g")}
                    {" · "}C {formatNutrient(food.nutrients.carbohydratesG, "g")}
                    {" · "}F {formatNutrient(food.nutrients.fatG, "g")}
                  </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void selectFood(food,
                    describedFood?.unit && describedFood.quantity !== null && describedFood.quantity <= 10000
                      ? { quantity: describedFood.quantity, unit: describedFood.unit }
                      : undefined
                  )}
                  disabled={isPending || detailPending}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-blue-100 px-3 text-sm font-semibold text-electric hover:border-electric disabled:opacity-50"
                >
                  {detailPending ? "Loading…" : "Select"}
                  <ArrowDown aria-hidden="true" size={15} />
                </button>
              </li>
            ))}
          </ul>

          {selectedFood && selectedDetails && (
            <form
              onSubmit={submitFoodLog}
              className="mt-5 rounded-2xl border border-electric/25 bg-ice/40 p-4"
            >
              <h3 className="text-base font-semibold text-midnight">
                Confirm food and serving
              </h3>
              <p className="mt-1 text-sm font-medium text-deep-ocean">
                {selectedDetails.name}
                {selectedDetails.brand ? ` · ${selectedDetails.brand}` : ""}
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-600">
                {selectedDetails.servingDescription} · Nutrition basis:{" "}
                {selectedDetails.basisQuantity} {selectedDetails.basisUnit}
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <label className="text-xs font-medium text-deep-ocean">
                  Quantity ({selectedDetails.basisUnit})
                  <input
                    type="number"
                    min="0.001"
                    max="10000"
                    step="any"
                    value={quantity}
                    disabled={isPending}
                    onChange={(event) => setQuantity(event.target.value)}
                    className={`${fieldClass()} mt-1`}
                    required
                  />
                </label>
                <label className="text-xs font-medium text-deep-ocean">
                  Meal
                  <select
                    value={mealType}
                    disabled={isPending}
                    onChange={(event) =>
                      setMealType(event.target.value as MealType)
                    }
                    className={`${fieldClass()} mt-1`}
                  >
                    {meals.map((meal) => (
                      <option key={meal.value} value={meal.value}>
                        {meal.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="text-xs text-deep-ocean sm:col-span-3">
                  Calculated amount · {selectedDetails.attribution}
                  <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <PreviewNutrient
                      label="Calories"
                      value={selectedPreview?.calories ?? null}
                      unit="kcal"
                    />
                    <PreviewNutrient
                      label="Protein"
                      value={selectedPreview?.proteinG ?? null}
                      unit="g"
                    />
                    <PreviewNutrient
                      label="Carbohydrates"
                      value={selectedPreview?.carbohydratesG ?? null}
                      unit="g"
                    />
                    <PreviewNutrient
                      label="Fat"
                      value={selectedPreview?.fatG ?? null}
                      unit="g"
                    />
                  </dl>
                </div>
              </div>
              <button
                type="submit"
                disabled={isPending}
                className="mt-4 min-h-11 rounded-xl bg-electric px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
              >
                {isPending ? "Saving…" : "Confirm and log food"}
              </button>
              {favoritesAvailable && (
                <button
                  type="button"
                  onClick={favoriteSelectedFood}
                  disabled={isPending}
                  className="ml-2 min-h-11 rounded-lg px-3 text-sm font-medium text-foreground disabled:opacity-60"
                >
                  {selectedIsFavorite ? "Update default portion" : "Save to favorites"}
                </button>
              )}
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  setSelectedFood(null);
                  setSelectedCustomFood(null);
                }}
                className="ml-2 min-h-11 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-white"
              >
                Cancel
              </button>
            </form>
          )}
        </section>

        <aside className="space-y-6">
          <section className="app-panel rounded-2xl border border-blue-100 bg-white p-5 sm:p-6">
            <p className="text-sm font-medium text-slate-600">Your private foods</p>
            <h2 className="mt-1 text-xl font-semibold text-midnight">
              Custom foods
            </h2>
            <ul className="mt-3 divide-y divide-blue-50">
              {customFoods.map((food) => (
                <li
                  key={food.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-midnight">
                      {food.name}
                    </span>
                    <span className="block text-xs text-slate-600">
                      {food.serving_description} ·{" "}
                      {formatCalories(food.calories)}
                    </span>
                  </span>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => chooseCustomFood(food)}
                      disabled={isPending}
                      className="min-h-10 rounded-lg border border-blue-100 px-3 text-sm font-semibold text-electric hover:border-electric"
                    >
                      Select
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomFoodToEdit(food)}
                      disabled={isPending}
                      aria-label={`Edit ${food.name}`}
                      className="min-h-11 rounded-lg px-2 text-sm font-semibold text-electric"
                    >
                      Edit
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            {customFoods.length === 0 && (
              <p className="mt-3 text-sm text-slate-600">
                Foods you create are visible only to you.
              </p>
            )}
            {selectedCustomFood && selectedDetails && (
              <form
                onSubmit={submitFoodLog}
                className="mt-4 rounded-xl border border-electric/25 bg-ice/40 p-4"
              >
                <h3 className="text-sm font-semibold text-midnight">
                  Confirm {selectedCustomFood.name}
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  {selectedCustomFood.serving_description} · nutrition per
                  serving
                </p>
                <label className="mt-3 block text-xs font-medium text-deep-ocean">
                  Quantity (servings)
                  <input
                    type="number"
                    min="0.001"
                    max="10000"
                    step="any"
                    value={quantity}
                    disabled={isPending}
                    onChange={(event) => setQuantity(event.target.value)}
                    className={`${fieldClass()} mt-1`}
                    required
                  />
                </label>
                <label className="mt-3 block text-xs font-medium text-deep-ocean">
                  Meal
                  <select
                    value={mealType}
                    disabled={isPending}
                    onChange={(event) =>
                      setMealType(event.target.value as MealType)
                    }
                    className={`${fieldClass()} mt-1`}
                  >
                    {meals.map((meal) => (
                      <option key={meal.value} value={meal.value}>
                        {meal.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  disabled={isPending}
                  className="mt-3 min-h-11 rounded-xl bg-electric px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
                >
                  {isPending ? "Saving…" : "Confirm and log food"}
                </button>
                {favoritesAvailable && (
                  <button
                    type="button"
                    onClick={favoriteSelectedFood}
                    disabled={isPending}
                    className="ml-2 min-h-11 rounded-lg px-3 text-sm font-medium text-foreground disabled:opacity-60"
                  >
                    {selectedIsFavorite ? "Update default portion" : "Save to favorites"}
                  </button>
                )}
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setSelectedCustomFood(null)}
                  className="ml-2 min-h-11 px-2 text-sm font-semibold text-slate-600"
                >
                  Cancel
                </button>
              </form>
            )}
          </section>

          <CustomFoodForm
            key={customFoodToEdit?.id ?? "new"}
            food={customFoodToEdit}
            disabled={isPending}
            onSubmit={submitCustomFood}
            onCancel={() => setCustomFoodToEdit(null)}
          />
        </aside>
      </div>

      <MealPlanner
        key={`meal-planner-${planDate}`}
        plans={plannedMeals}
        meals={savedMeals}
        date={planDate}
        localDate={localDate}
        today={today}
        available={mealPlansAvailable}
        planWeek={planWeek}
        consumed={plannedDayConsumed}
        consumptionUnavailable={plannedDayConsumptionUnavailable}
      />

      <SavedMeals
        key={`saved-meals-${localDate}`}
        meals={savedMeals}
        localDate={localDate}
        today={today}
        hasLogs={logs.length > 0}
        available={savedMealsAvailable}
      />

      <section aria-labelledby="meal-history-heading" className="mt-8">
        <div className="mb-4">
          <p className="text-sm font-medium text-slate-600">Saved entries</p>
          <h2 id="meal-history-heading" className="mt-1 text-xl font-semibold text-midnight">
            Meal history
          </h2>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {meals.map((meal) => {
            const mealLogs = logs.filter((log) => log.meal_type === meal.value);
            const mealTotals = totals[meal.value];
            return (
              <section
                key={meal.value}
                aria-labelledby={`meal-${meal.value}`}
                className="app-panel rounded-2xl border border-blue-100 bg-white p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3
                    id={`meal-${meal.value}`}
                    className="text-lg font-semibold text-midnight"
                  >
                    {meal.label}
                  </h3>
                  <p className="text-sm font-semibold text-deep-ocean">
                    {mealTotals.incomplete.calories && mealTotals.values.calories !== null ? "Partial · " : ""}
                    {formatCalories(mealTotals.values.calories)}
                  </p>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Protein {subtotalValue(mealTotals.values.proteinG, mealTotals.incomplete.proteinG)}
                  {" · "}Carbs {subtotalValue(mealTotals.values.carbohydratesG, mealTotals.incomplete.carbohydratesG)}
                  {" · "}Fat {subtotalValue(mealTotals.values.fatG, mealTotals.incomplete.fatG)}
                </p>
                {mealLogs.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-600">
                    No foods logged for this meal yet.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-blue-50">
                    {mealLogs.map((log) => (
                      <FoodLogRow
                        key={log.id}
                        log={log}
                        disabled={isPending}
                        onSave={saveEdit}
                        onDelete={removeLog}
                      />
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function PreviewNutrient({
  label,
  value,
  unit,
}: {
  label: string;
  value: number | null;
  unit: string;
}) {
  return (
    <div>
      <dt className="text-slate-600">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-deep-ocean">
        {formatNutrient(value, unit)}
      </dd>
    </div>
  );
}

function SummaryCard({
  label,
  consumed,
  target,
  unit,
  incomplete,
  prominent = false,
}: {
  label: string;
  consumed: number | null;
  target: number | null;
  unit: string;
  incomplete: boolean;
  prominent?: boolean;
}) {
  const ratio =
    consumed !== null && target && target > 0
      ? Math.min((consumed / target) * 100, 100)
      : 0;
  return (
    <div className={`rounded-2xl border border-white/10 bg-white/5 p-4 ${prominent ? "sm:col-span-2 lg:col-span-1" : ""}`}>
      <p className="text-xs font-medium text-blue-100/70">{label}</p>
      <p className="mt-1 text-lg font-semibold text-white">
        {consumed === null ? "Unavailable" : `${roundNutritionForDisplay(consumed)} ${unit}`}
        {incomplete && consumed !== null ? " · partial" : ""}
      </p>
      <p className="mt-1 text-xs text-blue-100/60">
        {target === null ? "Target not set" : `of ${target} ${unit}`}
      </p>
      {target !== null && target > 0 && consumed !== null && (
        <div
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          aria-label={`${label} progress`}
          aria-valuemin={0}
          aria-valuemax={target}
          aria-valuenow={Math.min(consumed, target)}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-electric to-sky"
            style={{ width: `${ratio}%` }}
          />
        </div>
      )}
    </div>
  );
}

function CustomFoodForm({
  food,
  disabled,
  onSubmit,
  onCancel,
}: {
  food: CustomFood | null;
  disabled: boolean;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
}) {
  const nutrition = {
    calories: food?.calories,
    proteinG: food?.protein_g,
    carbohydratesG: food?.carbohydrates_g,
    fatG: food?.fat_g,
  };
  return (
    <details open={food ? true : undefined} className="app-panel rounded-2xl border border-blue-100 bg-white p-5 sm:p-6">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-base font-semibold text-midnight">
        <Plus aria-hidden="true" size={18} className="text-electric" />
        {food ? `Edit ${food.name}` : "Create a custom food"}
      </summary>
      <p className="mt-2 text-xs leading-5 text-slate-600">
        Custom foods are private to your account. Values are recorded for one
        serving; missing values stay unavailable.
      </p>
      <form onSubmit={onSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium text-deep-ocean sm:col-span-2">
          Food name
          <input name="name" defaultValue={food?.name} disabled={disabled} required maxLength={160} className={`${fieldClass()} mt-1`} />
        </label>
        <label className="text-xs font-medium text-deep-ocean">
          Brand (optional)
          <input name="brand" defaultValue={food?.brand ?? ""} disabled={disabled} maxLength={120} className={`${fieldClass()} mt-1`} />
        </label>
        <label className="text-xs font-medium text-deep-ocean">
          Serving description
          <input
            name="servingDescription"
            defaultValue={food?.serving_description}
            disabled={disabled}
            required
            maxLength={160}
            placeholder="1 cup"
            className={`${fieldClass()} mt-1`}
          />
        </label>
        <label className="text-xs font-medium text-deep-ocean">
          Serving size
          <input
            name="servingSize"
            defaultValue={food?.serving_size}
            type="number"
            disabled={disabled}
            min="0.001"
            step="any"
            required
            className={`${fieldClass()} mt-1`}
          />
        </label>
        <label className="text-xs font-medium text-deep-ocean">
          Size unit
          <select name="servingUnit" defaultValue={food?.serving_unit ?? "g"} disabled={disabled} className={`${fieldClass()} mt-1`}>
            <option value="g">g</option>
            <option value="ml">ml</option>
            <option value="piece">piece</option>
          </select>
        </label>
        {(
          [
            ["calories", "Calories (kcal)"],
            ["proteinG", "Protein (g)"],
            ["carbohydratesG", "Carbohydrates (g)"],
            ["fatG", "Fat (g)"],
          ] as const
        ).map(([name, label]) => (
          <label key={name} className="text-xs font-medium text-deep-ocean">
            {label}
            <input
              name={name}
              defaultValue={nutrition[name] ?? ""}
              type="number"
              disabled={disabled}
              min="0"
              step="any"
              className={`${fieldClass()} mt-1`}
            />
          </label>
        ))}
        <button
          type="submit"
          disabled={disabled}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-blue-100 px-4 text-sm font-semibold text-deep-ocean hover:border-electric disabled:opacity-60 sm:col-span-2"
        >
          <Plus aria-hidden="true" size={16} />
          {food ? "Save changes" : "Save custom food"}
        </button>
        {food && <button type="button" onClick={onCancel} disabled={disabled} className="min-h-11 text-sm disabled:opacity-60 sm:col-span-2">Cancel editing</button>}
      </form>
    </details>
  );
}

function FoodLogRow({
  log,
  disabled,
  onSave,
  onDelete,
}: {
  log: FoodLog;
  disabled: boolean;
  onSave: (id: string, updatedAt: string, quantity: string, mealType: MealType) => Promise<boolean>;
  onDelete: (id: string, updatedAt: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [quantity, setQuantity] = useState(String(log.quantity));
  const [mealType, setMealType] = useState(log.meal_type);
  const [error, setError] = useState("");

  return (
    <li className="py-3">
      <details className="group">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-electric">
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-midnight">
              {log.food_name_snapshot}
            </span>
            <span className="mt-1 block text-xs text-slate-600">
              {log.brand_snapshot ? `${log.brand_snapshot} · ` : ""}
              {quantityLabel(log.quantity, log.quantity_unit)} ·{" "}
              {formatCalories(log.calories)}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-electric">
            Details
            <ArrowDown
              aria-hidden="true"
              size={14}
              className="transition-transform group-open:rotate-180"
            />
          </span>
        </summary>
        <div className="mt-3 rounded-xl bg-cloud p-3">
          <p className="text-xs text-slate-700">
            Protein {formatNutrient(log.protein_g, "g")} · Carbohydrates{" "}
            {formatNutrient(log.carbohydrates_g, "g")} · Fat{" "}
            {formatNutrient(log.fat_g, "g")}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {log.source_attribution}
            {log.estimation_confidence
              ? ` · ${log.estimation_confidence} confidence`
              : ""}
          </p>
          {log.estimation_note && (
            <p className="mt-1 text-xs text-slate-600">
              Estimate note: {log.estimation_note}
            </p>
          )}
        <div className="mt-2 flex justify-end gap-1">
          <button
            type="button"
            onClick={() => setEditing((current) => !current)}
            disabled={disabled}
            aria-label={`Edit ${log.food_name_snapshot}`}
            className="min-h-9 rounded-lg px-2 text-xs font-semibold text-electric hover:bg-cloud"
          >
            {editing ? "Cancel" : "Edit"}
          </button>
          <button
            type="button"
            onClick={() => onDelete(log.id, log.updated_at)}
            disabled={disabled}
            aria-label={`Delete ${log.food_name_snapshot}`}
            className="inline-flex min-h-9 items-center rounded-lg px-2 text-destructive hover:bg-red-50"
          >
            <Trash2 aria-hidden="true" size={15} />
          </button>
        </div>
      {editing && (
        <form
          className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
          onSubmit={async (event) => {
            event.preventDefault();
            const value = Number(quantity);
            if (!Number.isFinite(value) || value <= 0 || value > 10000) {
              setError("Enter a quantity greater than 0 and no more than 10,000.");
              return;
            }
            setError("");
            const saved = await onSave(log.id, log.updated_at, quantity, mealType);
            if (saved) setEditing(false);
          }}
        >
          <label className="text-xs font-medium text-deep-ocean">
            Quantity ({log.quantity_unit})
            <input
              type="number"
              min="0.001"
              max="10000"
              step="any"
              disabled={disabled}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              className={`${fieldClass()} mt-1`}
            />
          </label>
          <label className="text-xs font-medium text-deep-ocean">
            Meal
            <select
              disabled={disabled}
              value={mealType}
              onChange={(event) => setMealType(event.target.value as MealType)}
              className={`${fieldClass()} mt-1`}
            >
              {meals.map((meal) => (
                <option key={meal.value} value={meal.value}>
                  {meal.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={disabled}
            className="self-end min-h-11 rounded-xl bg-electric px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            Save
          </button>
          {error && (
            <p role="alert" className="text-xs text-destructive sm:col-span-3">
              {error}
            </p>
          )}
        </form>
      )}
        </div>
      </details>
    </li>
  );
}

function quantityLabel(quantity: number, unit: string) {
  return `${roundNutritionForDisplay(quantity, 3)} ${unit}`;
}

function subtotalValue(value: number | null, incomplete: boolean) {
  const formatted = value === null ? "Unavailable" : `${roundNutritionForDisplay(value)} g`;
  return incomplete && value !== null ? `partial ${formatted}` : formatted;
}
