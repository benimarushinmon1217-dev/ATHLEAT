"use client";

import { useState } from "react";

import { getFoodDescriptionReview, type DescribedFood } from "@/features/nutrition/food-description";

export function FoodDescriptionSearch({
  onSearch,
  disabled = false,
}: {
  onSearch: (food: DescribedFood) => void;
  disabled?: boolean;
}) {
  const [description, setDescription] = useState("");
  const [foods, setFoods] = useState<DescribedFood[]>([]);
  const [omittedCount, setOmittedCount] = useState(0);

  return (
    <div className="mt-3 border-t border-border pt-3">
      <p className="text-sm text-muted-foreground">
        Split a meal into ingredients, then look up each food.
      </p>
      <form
        className="mt-2 grid gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const review = getFoodDescriptionReview(description);
          setFoods(review.foods);
          setOmittedCount(review.omittedCount);
        }}
      >
        <label className="grid gap-1 text-sm">
          Meal description
          <input
            value={description}
            disabled={disabled}
            onChange={(event) => {
              setDescription(event.target.value);
              setFoods([]);
              setOmittedCount(0);
            }}
            maxLength={500}
            required
            placeholder="200g cooked rice and 150g chicken breast"
            className="min-h-11 rounded-lg border border-input bg-background px-3 text-foreground"
          />
        </label>
        <button type="submit" disabled={disabled} className="min-h-11 justify-self-start rounded-lg border border-border px-3 text-sm disabled:opacity-60">Review ingredients</button>
      </form>
      {omittedCount > 0 && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          {omittedCount} more {omittedCount === 1 ? "ingredient was" : "ingredients were"} omitted. Use shorter meal descriptions to review them.
        </p>
      )}
      {!!foods.length && (
        <ul className="mt-3 grid gap-2">
          {foods.map((food, index) => (
            <li key={index} className="grid gap-1 sm:grid-cols-[minmax(0,1fr)_auto]">
              <label className="grid gap-1 text-sm">
                Food {index + 1}
                <input
                  value={food.foodName}
                  disabled={disabled}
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
                disabled={disabled || food.foodName.trim().length < 2}
                className="min-h-11 self-center rounded-lg border border-border px-3 text-sm disabled:opacity-60"
              >
                Find match
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
