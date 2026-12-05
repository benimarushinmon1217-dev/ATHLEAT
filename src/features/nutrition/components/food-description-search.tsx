"use client";

import { useState } from "react";

import { parseFoodDescription, type DescribedFood } from "@/features/nutrition/food-description";

export function FoodDescriptionSearch({ onSearch }: { onSearch: (food: DescribedFood) => void }) {
  const [description, setDescription] = useState("");
  const [foods, setFoods] = useState<DescribedFood[]>([]);

  return (
    <details className="mt-4 border-t border-border pt-4">
      <summary className="min-h-11 cursor-pointer font-medium text-foreground">Search from a meal description</summary>
      <p className="text-sm text-muted-foreground">Review each item, choose a matching food, and confirm its portion.</p>
      <form
        className="mt-2 grid gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setFoods(parseFoodDescription(description));
        }}
      >
        <label className="grid gap-1 text-sm">
          Meal description
          <input
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              setFoods([]);
            }}
            maxLength={500}
            required
            placeholder="200g cooked rice and 150g chicken breast"
            className="min-h-11 rounded-lg border border-input bg-background px-3 text-foreground"
          />
        </label>
        <button type="submit" className="min-h-11 justify-self-start rounded-lg border border-border px-3 text-sm">Review ingredients</button>
      </form>
      {!!foods.length && (
        <ul className="mt-3 grid gap-2">
          {foods.map((food, index) => (
            <li key={index} className="grid gap-1 sm:grid-cols-[minmax(0,1fr)_auto]">
              <label className="grid gap-1 text-sm">
                Food {index + 1}
                <input
                  value={food.foodName}
                  onChange={(event) => {
                    const value = event.target.value;
                    setFoods(foods.map((item, position) => position === index ? { ...item, foodName: value } : item));
                  }}
                  maxLength={100}
                  className="min-h-11 rounded-lg border border-input bg-background px-3 text-foreground"
                />
                <span className="text-xs text-muted-foreground">
                  {food.quantity === null ? "Quantity needed"
                    : food.unit ? `${food.quantity} ${food.unit} · check portion`
                    : `${food.quantity} ${food.originalUnit ?? "counted"} · choose a matching serving`}
                </span>
              </label>
              <button
                type="button"
                onClick={() => onSearch(food)}
                disabled={food.foodName.trim().length < 2}
                className="min-h-11 self-center rounded-lg border border-border px-3 text-sm disabled:opacity-60"
              >
                Find match
              </button>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
