"use client";

import { useState } from "react";

import type { FavoriteFood } from "@/features/nutrition/favorite-foods-data";

export function FavoriteFoods({
  foods,
  available,
  disabled,
  onSelect,
  onRemove,
}: {
  foods: FavoriteFood[];
  available: boolean;
  disabled: boolean;
  onSelect: (food: FavoriteFood) => void;
  onRemove: (food: FavoriteFood) => void;
}) {
  const [query, setQuery] = useState("");
  const visible = foods.filter(({ name }) =>
    name.toLowerCase().includes(query.trim().toLowerCase()));

  if (!available) {
    return (
      <p id="favorite-foods" role="status" className="mt-3 text-xs text-muted-foreground">
        Favorites are unavailable right now.
      </p>
    );
  }
  if (!foods.length) return null;

  return (
    <section aria-labelledby="favorite-foods" className="mt-4 border-t border-border pt-4 text-foreground">
      <h3 id="favorite-foods" className="font-semibold">Favorite foods</h3>
      <>
          <label className="mt-2 grid gap-1 text-sm">
            Filter favorites
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="min-h-11 rounded-lg border border-input bg-background px-3"
            />
          </label>
          {visible.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No favorites match.</p>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {visible.map((food) => (
                <li key={`${food.provider}:${food.id}`} className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onSelect(food)}
                    className="min-h-11 py-1 text-left text-sm font-medium disabled:opacity-60"
                  >
                    <span>{food.name}</span>
                    <span className="ml-2 whitespace-nowrap text-xs font-normal text-muted-foreground">
                      {food.quantity} {food.unit}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Remove ${food.name} from favorites`}
                    onClick={() => onRemove(food)}
                    className="min-h-11 shrink-0 px-2 text-sm text-muted-foreground disabled:opacity-60"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
      </>
    </section>
  );
}
