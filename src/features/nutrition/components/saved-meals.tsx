"use client";

import { useState, useTransition, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { mealTypes, type SavedMeal } from "@/domain/nutrition/saved-meal";
import {
  logReusableMeal,
  removeSavedMeal,
  saveMealFromHistory,
} from "@/features/nutrition/saved-meal-actions";
import type { NutritionActionResult } from "@/features/nutrition/actions";

const fieldClass = "min-h-11 w-full rounded-lg border border-input bg-background px-3 text-foreground";

function MealSelect({ label, name }: { label: string; name: string }) {
  return (
    <label className="grid gap-1 text-sm font-medium">
      {label}
      <select name={name} className={fieldClass} defaultValue="breakfast">
        {mealTypes.map((meal) => (
          <option key={meal} value={meal}>{meal[0].toUpperCase() + meal.slice(1)}</option>
        ))}
      </select>
    </label>
  );
}

export function SavedMeals({
  meals,
  localDate,
  today,
  hasLogs,
  available,
}: {
  meals: SavedMeal[];
  localDate: string;
  today: string;
  hasLogs: boolean;
  available: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [query, setQuery] = useState("");
  const visibleMeals = meals.filter(({ name }) =>
    name.toLowerCase().includes(query.trim().toLowerCase())
  );

  function submit(
    event: FormEvent<HTMLFormElement>,
    action: (formData: FormData) => Promise<NutritionActionResult>,
    success: string,
  ) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await action(formData);
        setMessage(result.ok
          ? { text: success, error: false }
          : { text: result.error, error: true });
      } catch {
        setMessage({ text: "The meal could not be changed. Try again.", error: true });
      }
    });
  }

  return (
    <section aria-labelledby="saved-meals-heading" className="mt-8 rounded-2xl border border-border bg-card p-5 text-card-foreground">
      <h2 id="saved-meals-heading" className="text-xl font-semibold">Saved meals</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Save a logged meal as a recipe and choose how many servings to add to {localDate}.
      </p>
      {message && (
        <p role={message.error ? "alert" : "status"} className="mt-3 text-sm">
          {message.text}
        </p>
      )}
      {available ? (
        <div className="mt-4 grid gap-4">
          {meals.length > 0 ? (
            <label className="grid gap-1 text-sm font-medium">
              Search saved meals and recipes
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} className={fieldClass} />
            </label>
          ) : (
            <p className="text-sm text-muted-foreground">You haven’t saved any meals yet.</p>
          )}
          {!!meals.length && !visibleMeals.length && (
            <p role="status" className="text-sm text-muted-foreground">No saved meals match your search.</p>
          )}
          {visibleMeals.map((meal) => (
            <details key={meal.id} className="rounded-lg border border-border p-3">
              <summary className="min-h-10 cursor-pointer font-medium">
                {meal.name} <span className="text-sm text-muted-foreground">· {meal.servings} {meal.servings === 1 ? "serving" : "servings"}</span>
              </summary>
              <ul className="mb-3 text-sm text-muted-foreground">
                {meal.ingredients.map((ingredient, index) => (
                  <li key={index}>{ingredient.food_name_snapshot} · {ingredient.quantity} {ingredient.quantity_unit}</li>
                ))}
              </ul>
              <form onSubmit={(event) => submit(event, (data) => logReusableMeal({
                source: "saved",
                id: meal.id,
                servings: Number(data.get("servings")),
                targetDate: localDate,
                targetMeal: data.get("meal"),
              }), "Meal added to your log.")}>
                <fieldset disabled={pending} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
                  <MealSelect label="Add to" name="meal" />
                  <label className="grid gap-1 text-sm font-medium">
                    Servings to log
                    <input className={fieldClass} name="servings" type="number" min="0.001" max="1000" step="0.001" defaultValue="1" required />
                  </label>
                  <Button type="submit" className="min-h-11">Log meal</Button>
                </fieldset>
              </form>
              <form onSubmit={(event) => submit(event, () => removeSavedMeal(meal.id), "Saved meal removed.")}>
                <Button type="submit" disabled={pending} variant="ghost" className="mt-2 min-h-11">Remove saved meal</Button>
              </form>
            </details>
          ))}
          {hasLogs && (
            <details className="rounded-lg border border-border p-3">
              <summary className="min-h-10 cursor-pointer font-medium">Save a meal from this day</summary>
              <form onSubmit={(event) => submit(event, (data) => saveMealFromHistory({
                name: data.get("name"),
                servings: Number(data.get("servings")),
                sourceDate: localDate,
                sourceMeal: data.get("meal"),
              }), "Meal saved.")}>
                <fieldset disabled={pending} className="grid items-end gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-sm font-medium">
                    Recipe name
                    <input className={fieldClass} name="name" maxLength={100} required />
                  </label>
                  <MealSelect label="Meal to save" name="meal" />
                  <label className="grid gap-1 text-sm font-medium">
                    Servings in the logged recipe
                    <input className={fieldClass} name="servings" type="number" min="1" max="1000" step="1" defaultValue="1" required />
                  </label>
                  <Button type="submit" className="min-h-11">Save meal</Button>
                </fieldset>
              </form>
            </details>
          )}
        </div>
      ) : (
        <p role="alert" className="mt-3 text-sm text-muted-foreground">Saved meals are temporarily unavailable.</p>
      )}
      <details className="mt-4 rounded-lg border border-border p-3">
        <summary className="min-h-10 cursor-pointer font-medium">Copy a logged meal</summary>
        <form onSubmit={(event) => submit(event, (data) => logReusableMeal({
          source: "history",
          sourceDate: data.get("sourceDate"),
          sourceMeal: data.get("sourceMeal"),
          targetDate: localDate,
          targetMeal: data.get("meal"),
        }), "Meal copied to your log.")}>
          <fieldset disabled={pending} className="grid items-end gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium">
              Copy from date
              <input className={fieldClass} name="sourceDate" type="date" defaultValue={localDate} max={today} required />
            </label>
            <MealSelect label="Meal to copy" name="sourceMeal" />
            <MealSelect label={"Add to " + localDate} name="meal" />
            <Button type="submit" className="min-h-11">Copy meal</Button>
          </fieldset>
        </form>
      </details>
    </section>
  );
}
