import Link from "next/link";

import {
  getRemainingCalories,
  roundNutritionForDisplay,
  summarizeFoodLogs,
} from "@/domain/nutrition/calculations";
import type {
  DailyTargetValues,
  FoodLog,
} from "@/domain/nutrition/types";

function MacroProgress({
  label,
  consumed,
  target,
  incomplete,
}: {
  label: string;
  consumed: number | null;
  target: number | null;
  incomplete: boolean;
}) {
  const progress =
    consumed !== null && target && target > 0
      ? Math.min((consumed / target) * 100, 100)
      : 0;
  return (
    <div className="min-w-0">
      <div className="text-xs">
        <span className="block font-medium text-deep-ocean">{label}</span>
        <span className="mt-1 block break-words text-slate-600">
          {consumed === null ? "—" : `${roundNutritionForDisplay(consumed)} g`}
          {incomplete ? " · partial" : ""}
          {target === null ? "" : ` / ${target} g`}
        </span>
      </div>
      {target !== null && target > 0 && consumed !== null && (
        <div
          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-blue-50"
          role="progressbar"
          aria-label={`${label} consumed`}
          aria-valuemin={0}
          aria-valuemax={target}
          aria-valuenow={Math.min(consumed, target)}
        >
          <div
            className="app-progress-fill h-full rounded-full bg-gradient-to-r from-electric to-sky"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}

export function TodayNutritionSummary({
  logs,
  targets,
  error,
}: {
  logs: FoodLog[];
  targets: DailyTargetValues | null;
  error?: boolean;
}) {
  const summary = summarizeFoodLogs(logs).daily;
  const calories = logs.length > 0 && !logs.some((log) => log.calories !== null)
    ? null
    : summary.values.calories;
  const consumedMacro = (
    key: "protein_g" | "carbohydrates_g" | "fat_g",
    amount: number | null,
  ) => logs.length > 0 && !logs.some((log) => log[key] !== null) ? null : amount;
  const remaining = summary.incomplete.calories || calories === null
    ? null
    : getRemainingCalories(calories, targets);
  const calorieTarget = targets?.calories ?? null;
  const calorieProgress =
    calories !== null && calorieTarget && calorieTarget > 0
      ? Math.min(calories / calorieTarget, 1)
      : 0;
  const ringCircumference = 2 * Math.PI * 37;

  return (
    <section
      aria-labelledby="today-nutrition-heading"
      className="app-panel mt-8 rounded-2xl border border-blue-100 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-600">Nutrition today</p>
          <h2
            id="today-nutrition-heading"
            className="mt-1 text-lg font-semibold text-midnight"
          >
            {error ? "Nutrition summary unavailable" : "Daily progress"}
          </h2>
        </div>
        <Link
          href="/nutrition"
          className="app-action-link inline-flex min-h-10 items-center rounded-xl bg-electric px-3.5 text-sm font-semibold text-white hover:bg-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric"
        >
          Log food
        </Link>
      </div>
      {error ? (
        <p role="alert" className="mt-4 text-sm text-slate-600">
          Today’s food logs could not be loaded. Open the nutrition tracker to
          retry.
        </p>
      ) : (
        <>
          <div className="mt-5 grid items-center gap-6">
            <div className="flex items-center gap-4">
              <div className="relative size-28 shrink-0">
                <svg
                  viewBox="0 0 100 100"
                  role={calories === null || calorieTarget === null ? undefined : "progressbar"}
                  aria-hidden={calories === null || calorieTarget === null ? true : undefined}
                  aria-label="Daily calories consumed"
                  aria-valuemin={0}
                  aria-valuemax={calorieTarget ?? 0}
                  aria-valuenow={calories === null ? undefined : Math.min(calories, calorieTarget ?? calories)}
                  className="size-full -rotate-90"
                >
                  <circle
                    cx="50"
                    cy="50"
                    r="37"
                    fill="none"
                    stroke="var(--muted)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="37"
                    fill="none"
                    stroke="url(#calorie-ring-gradient)"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={
                      ringCircumference * (1 - calorieProgress)
                    }
                  />
                  <defs>
                    <linearGradient
                      id="calorie-ring-gradient"
                      x1="0"
                      y1="0"
                      x2="1"
                      y2="1"
                    >
                      <stop stopColor="var(--chart-primary)" />
                      <stop offset="1" stopColor="var(--chart-accent)" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-bold leading-none text-midnight">
                    {calorieTarget && calories !== null
                      ? `${Math.round(calorieProgress * 100)}%`
                      : "—"}
                  </span>
                  <span className="mt-1 text-[10px] text-slate-500">target</span>
                </div>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Calories consumed
                </p>
                <p className="mt-1 text-2xl font-semibold text-midnight">
                  {calories === null
                    ? "Calories unavailable"
                    : `${summary.incomplete.calories ? "Partial · " : ""}${roundNutritionForDisplay(calories, 0).toLocaleString("en-US")} kcal`}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  {targets
                    ? remaining === null
                      ? "Remaining unavailable"
                      : `${roundNutritionForDisplay(remaining, 0).toLocaleString("en-US")} kcal remaining`
                    : "No daily calorie target"}
                </p>
                {calorieTarget !== null && (
                  <p className="mt-1 text-xs text-slate-500">
                    Daily target{" "}
                    {roundNutritionForDisplay(calorieTarget, 0).toLocaleString("en-US")} kcal
                  </p>
                )}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <MacroProgress
                label="Protein"
                consumed={consumedMacro("protein_g", summary.values.proteinG)}
                target={targets?.protein_g ?? null}
                incomplete={summary.incomplete.proteinG}
              />
              <MacroProgress
                label="Carbohydrates"
                consumed={consumedMacro("carbohydrates_g", summary.values.carbohydratesG)}
                target={targets?.carbohydrates_g ?? null}
                incomplete={summary.incomplete.carbohydratesG}
              />
              <MacroProgress
                label="Fat"
                consumed={consumedMacro("fat_g", summary.values.fatG)}
                target={targets?.fat_g ?? null}
                incomplete={summary.incomplete.fatG}
              />
            </div>
          </div>
          {logs.length === 0 && (
            <p className="mt-4 text-xs text-slate-500">
              Nothing logged today yet. Your food history is available in the
              Nutrition tracker.
            </p>
          )}
          {logs.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Today’s logged meals">
              {(["breakfast", "lunch", "dinner", "snack"] as const).map((meal) => {
                const count = logs.filter((log) => log.meal_type === meal).length;
                return count > 0 && (
                  <li key={meal} className="rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">
                    <span className="capitalize">{meal}</span> · {count} {count === 1 ? "entry" : "entries"}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
