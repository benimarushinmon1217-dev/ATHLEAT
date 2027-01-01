"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import type { NutritionTotals } from "@/domain/nutrition/calculations";
import { mealTypes, type SavedMeal } from "@/domain/nutrition/saved-meal";
import { addMealPlan, convertMealPlan, copyMealPlanDay, copyMealPlanWeek, removeMealPlan, updateMealPlan } from "@/features/nutrition/meal-plan-actions";
import type { NutritionActionResult } from "@/features/nutrition/actions";
import type { PlannedMeal } from "@/features/nutrition/meal-plans-data";
import { firstMealPlanDate, getCopyWeekLimits, getMealPlanWeek, getMealPlanWeekStart } from "@/features/nutrition/meal-plan-week";
import { addCalendarDays } from "@/lib/dates/local-date";

const fieldClass = "min-h-11 rounded-lg border border-input bg-background px-3 text-sm text-foreground";
const labels = [
  { key: "calories", name: "Calories", unit: "kcal" },
  { key: "proteinG", name: "Protein", unit: "g" },
  { key: "carbohydratesG", name: "Carbohydrates", unit: "g" },
  { key: "fatG", name: "Fat", unit: "g" },
] as const;
const dayLabel = new Intl.DateTimeFormat(undefined, {
  timeZone: "UTC", weekday: "short", month: "short", day: "numeric",
});
const nutrientNumber = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

function displayNutrient(value: number | null, incomplete: boolean, unit: string) {
  if (value === null) return "Unavailable";
  return `${incomplete ? "Partial · " : ""}${nutrientNumber.format(value)} ${unit}`;
}

function PlanFields({ plan, date, today }: { plan?: PlannedMeal; date: string; today: string }) {
  return (
    <>
      <label className="grid gap-1 text-sm font-medium">
        Planned date
        <input
          name="date" type="date" required className={fieldClass}
          min={plan?.planned_date && plan.planned_date < today ? plan.planned_date : today}
          max={addCalendarDays(today, 365)}
          defaultValue={plan?.planned_date ?? (date >= today ? date : today)}
        />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Meal
        <select className={fieldClass} name="meal" defaultValue={plan?.meal_type ?? "breakfast"}>
          {mealTypes.map((meal) => <option key={meal} value={meal}>{meal[0].toUpperCase() + meal.slice(1)}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Servings
        <input
          name="servings" type="number" min="0.001" max="1000" step="0.001" required className={fieldClass}
          defaultValue={plan?.planned_servings ?? 1}
        />
      </label>
    </>
  );
}

export function MealPlanner({
  plans, meals, date, today, localDate, available, planWeek, consumed, consumptionUnavailable,
}: {
  plans: PlannedMeal[];
  meals: SavedMeal[];
  date: string;
  today: string;
  localDate: string;
  available: boolean;
  planWeek: Array<{ date: string; count: number }> | null;
  consumed: NutritionTotals | null;
  consumptionUnavailable: boolean;
}) {
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const nextDate = addCalendarDays(date, 1);
  const previousDate = addCalendarDays(date, -1);
  const week = getMealPlanWeek(date);
  const latestDate = addCalendarDays(today, 365);
  const copyWeek = getCopyWeekLimits(today, date);

  function plannerLink(target: string) {
    return `/nutrition?${new URLSearchParams({ date: localDate, planDate: target })}#meal-planner`;
  }

  function run<T>(action: () => Promise<NutritionActionResult<T>>, success: string | ((data: T | undefined) => string)) {
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await action();
        setMessage(result.ok
          ? { text: typeof success === "function" ? success(result.data) : success, error: false }
          : { text: result.error, error: true });
      } catch {
        setMessage({ text: "The meal plan could not be changed. Try again.", error: true });
      }
    });
  }

  function submit(event: FormEvent<HTMLFormElement>, plan?: PlannedMeal) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input = {
      id: plan?.id ?? data.get("recipe"),
      date: data.get("date"),
      meal: data.get("meal"),
      servings: Number(data.get("servings")),
    };
    if (plan) {
      const previous = { date: plan.planned_date, meal: plan.meal_type, servings: plan.planned_servings };
      run(() => updateMealPlan({ ...input, previous }), "Meal plan updated.");
    } else {
      run(() => addMealPlan(input), `Meal planned for ${input.date}.`);
    }
  }

  function copyDay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetDate = new FormData(event.currentTarget).get("destination");
    run(
      () => copyMealPlanDay({ sourceDate: date, targetDate }),
      (count) => count
        ? `${count} planned ${count === 1 ? "meal" : "meals"} copied to ${targetDate}.`
        : "No additional meals to copy.",
    );
  }

  function copyWeekFromDate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetDate = new FormData(event.currentTarget).get("destination");
    if (typeof targetDate !== "string" || !targetDate) return;
    run(
      () => copyMealPlanWeek({ sourceDate: date, targetDate }),
      (count) => count
        ? `${count} planned ${count === 1 ? "meal" : "meals"} copied to the week of ${getMealPlanWeekStart(targetDate)}.`
        : "No additional meals to copy.",
    );
  }

  return (
    <section aria-labelledby="meal-planner" className="mt-8 rounded-2xl border border-border bg-card p-5 text-card-foreground">
      <h2 id="meal-planner" className="text-xl font-semibold">Meal planner</h2>
      <p className="mt-1 text-sm text-muted-foreground">Review meals still planned alongside food already logged for the selected date.</p>
      {message && <p className="mt-3 text-sm" role={message.error ? "alert" : "status"}>{message.text}</p>}
      {!available ? <p role="alert" className="mt-3 text-sm text-muted-foreground">Meal planning is temporarily unavailable.</p> : (
        <>
          <nav aria-label="Meal planning dates" className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            {previousDate >= firstMealPlanDate && <Link href={plannerLink(previousDate)} className="flex min-h-11 items-center underline">Previous day</Link>}
            <time dateTime={date} className="font-medium">{date}</time>
            {nextDate <= latestDate && <Link href={plannerLink(nextDate)} className="flex min-h-11 items-center underline">Next day</Link>}
            {date !== today && <Link href={plannerLink(today)} className="flex min-h-11 items-center underline">Today</Link>}
          </nav>
          <form action="/nutrition#meal-planner" method="get" className="mt-1 flex flex-wrap items-end gap-2">
            <input type="hidden" name="date" value={localDate} />
            <label className="grid gap-1 text-sm">
              Go to planning date
              <input className={fieldClass} type="date" name="planDate" defaultValue={date} min={firstMealPlanDate} max={latestDate} required />
            </label>
            <Button type="submit" variant="outline" className="min-h-11">View</Button>
          </form>
          <nav aria-label="Planned week" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {week.filter((day) => day <= latestDate).map((day) => {
              const count = planWeek?.find((entry) => entry.date === day)?.count;
              return (
                <Link
                  key={day}
                  href={plannerLink(day)}
                  aria-current={day === date ? "date" : undefined}
                  className={`grid min-h-11 gap-0.5 rounded-lg border px-2 py-2 text-sm ${day === date ? "border-primary bg-muted font-semibold" : "border-border"}`}
                >
                  <time dateTime={day}>{dayLabel.format(new Date(`${day}T00:00:00.000Z`))}</time>
                  {count !== undefined && <span className="text-xs text-muted-foreground">{count ? `${count} planned` : "No meals"}</span>}
                </Link>
              );
            })}
          </nav>
          {planWeek === null && (
            <p role="alert" className="mt-2 text-sm text-muted-foreground">
              Weekly meal counts are temporarily unavailable.
            </p>
          )}
          {(plans.length > 0 || planWeek?.some(({ count }) => count > 0)) && (
            <details className="mt-3 rounded-lg border border-border p-3">
              <summary className="min-h-11 cursor-pointer text-sm font-medium">Copy the selected week</summary>
              <form onSubmit={copyWeekFromDate}>
                <fieldset disabled={pending} className="flex flex-wrap items-end gap-3">
                  <label className="grid gap-1 text-sm">
                    Date in destination week (Monday–Sunday)
                    <input className={fieldClass} type="date" name="destination" required
                      min={copyWeek.earliest} max={copyWeek.latest}
                      defaultValue={getMealPlanWeekStart(copyWeek.suggested) === week[0] ? undefined : copyWeek.suggested} />
                  </label>
                  <Button type="submit" variant="outline" className="min-h-11">Copy week</Button>
                </fieldset>
              </form>
              <p className="mt-2 text-sm text-muted-foreground">Keeps existing plans and adds meals to the matching weekdays.</p>
            </details>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold">Still planned</h3>
              {plans.length ? (
                <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
                  {labels.map(({ key, name, unit }) => {
                    const known = plans.flatMap((plan) => plan.totals[key] === null ? [] : [plan.totals[key]]);
                    return (
                      <div key={key}>
                        <dt className="text-muted-foreground">{name}</dt>
                        <dd>{displayNutrient(known.length ? known.reduce((sum, value) => sum + value, 0) : null,
                          plans.some((plan) => plan.incomplete[key]), unit)}</dd>
                      </div>
                    );
                  })}
                </dl>
              ) : <p className="mt-1 text-sm text-muted-foreground">No meals planned.</p>}
            </div>
            <div>
              <h3 className="text-sm font-semibold">Consumed</h3>
              {consumed ? (
                <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
                  {labels.map(({ key, name, unit }) => (
                    <div key={key}>
                      <dt className="text-muted-foreground">{name}</dt>
                      <dd>{displayNutrient(consumed.values[key], consumed.incomplete[key], unit)}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p role={consumptionUnavailable ? "alert" : undefined} className="mt-1 text-sm text-muted-foreground">
                  {consumptionUnavailable ? "Food logs are temporarily unavailable." : "No food logged for this day."}
                </p>
              )}
            </div>
          </div>
          {plans.length ? (
            <>
              <ul className="mt-4 grid gap-3">
                {plans.map((plan) => (
                  <li key={plan.id} className="rounded-lg border border-border px-3">
                    <details>
                      <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">
                        {plan.name} · <span className="capitalize">{plan.meal_type}</span> · {plan.planned_servings} serving(s)
                      </summary>
                      <form key={`${plan.planned_date}:${plan.meal_type}:${plan.planned_servings}`} onSubmit={(event) => submit(event, plan)}>
                        <fieldset disabled={pending} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <PlanFields plan={plan} date={date} today={today} />
                          <Button type="submit" variant="outline" className="min-h-11">Update plan</Button>
                        </fieldset>
                      </form>
                      <div className="my-3 flex flex-wrap gap-2">
                        {plan.planned_date <= today && (
                          <Button type="button" disabled={pending} onClick={() => run(() => convertMealPlan(plan.id), "Meal added to your food log.")} className="min-h-11">Confirm and log meal</Button>
                        )}
                        <Button type="button" variant="ghost" disabled={pending} onClick={() => run(() => removeMealPlan({
                          id: plan.id,
                          previous: { date: plan.planned_date, meal: plan.meal_type, servings: plan.planned_servings },
                        }), "Planned meal removed.")} className="min-h-11">Remove plan</Button>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
              <details className="mt-4 rounded-lg border border-border p-3">
                <summary className="min-h-11 cursor-pointer text-sm font-medium">Copy this day’s meal plan</summary>
                <form onSubmit={copyDay}>
                  <fieldset disabled={pending} className="flex flex-wrap items-end gap-3">
                    <label className="grid gap-1 text-sm">
                      Destination date
                      <input
                        className={fieldClass} type="date" name="destination" required
                        min={today} max={addCalendarDays(today, 365)}
                        defaultValue={date < today ? today : nextDate <= addCalendarDays(today, 365) ? nextDate : undefined}
                      />
                    </label>
                    <Button type="submit" variant="outline" className="min-h-11">Copy planned meals</Button>
                  </fieldset>
                </form>
              </details>
            </>
          ) : null}
          <details className="mt-4 rounded-lg border border-border p-3">
            <summary className="min-h-11 cursor-pointer text-sm font-medium">Plan a saved recipe</summary>
            {meals.length ? (
              <form onSubmit={submit}>
                <fieldset disabled={pending} className="grid items-end gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-sm font-medium">
                    Recipe
                    <select required name="recipe" className={fieldClass} defaultValue="">
                      <option value="" disabled>Choose a recipe</option>
                      {meals.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                    </select>
                  </label>
                  <PlanFields date={date} today={today} />
                  <Button type="submit" className="min-h-11">Add to plan</Button>
                </fieldset>
              </form>
            ) : <p className="text-sm text-muted-foreground">Save a logged meal as a recipe to plan it here.</p>}
          </details>
        </>
      )}
    </section>
  );
}
