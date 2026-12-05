"use client";

import { useState } from "react";
import { allocateMacroGrams, getMacroPercentages } from "@/domain/goals/macro-allocation";
import { calculateMacroCalories } from "@/domain/goals/nutrition-targets";

const fields = [
  ["protein", "Protein"], ["carbohydrates", "Carbohydrates"], ["fat", "Fat"],
] as const;

export function MacroPercentages({ calories, current, onApply }: {
  calories: number;
  current: { proteinG: number; carbohydratesG: number; fatG: number };
  onApply: (grams: NonNullable<ReturnType<typeof allocateMacroGrams>>) => void;
}) {
  const [shares, setShares] = useState(() => {
    const existing = getMacroPercentages(current);
    return {
      protein: existing?.protein.toString() ?? "",
      carbohydrates: existing?.carbohydrates.toString() ?? "",
      fat: existing?.fat.toString() ?? "",
    };
  });
  const split = Object.values(shares).every((value) => /^\d{1,3}$/.test(value))
    ? { protein: Number(shares.protein), carbohydrates: Number(shares.carbohydrates), fat: Number(shares.fat) }
    : null;
  const total = split === null ? null : split.protein + split.carbohydrates + split.fat;
  const grams = split && allocateMacroGrams(calories, split);

  return (
    <details className="rounded-xl border border-border bg-card p-4">
      <summary className="cursor-pointer text-sm font-semibold">Allocate by calorie percentage</summary>
      <div className="mt-3 space-y-3">
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {fields.map(([key, label]) => (
            <label key={key} className="min-w-0 text-xs font-medium sm:text-sm">
              {label} (%)
              <input
                className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-2 focus-visible:ring-2 focus-visible:ring-ring"
                inputMode="numeric"
                maxLength={3}
                value={shares[key]}
                onChange={(event) => setShares({ ...shares, [key]: event.target.value })}
              />
            </label>
          ))}
        </div>
        <p role="status" className="text-sm text-muted-foreground">
          {grams
            ? `Draft: ${grams.proteinG} g protein, ${grams.carbohydratesG} g carbohydrates, and ${grams.fatG} g fat (${calculateMacroCalories(grams).toLocaleString()} kcal after rounding).`
            : total === 100
              ? "Use a valid calorie target and percentages that produce grams within the field limits."
              : `Enter three whole percentages that total 100${total === null ? "." : ` (currently ${total}%).`}`}
        </p>
        <button
          type="button"
          disabled={!grams}
          onClick={() => { if (grams) onApply(grams); }}
          className="min-h-11 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-50"
        >
          Use these grams in the draft
        </button>
      </div>
    </details>
  );
}
