"use client";

import { Check, Leaf, Moon, Waves } from "lucide-react";

import {
  useTheme,
  type ThemePreference,
} from "@/components/theme/theme-provider";

const options: Array<{
  value: ThemePreference;
  label: string;
  description: string;
  Icon: typeof Moon;
  swatches: string[];
}> = [
  {
    value: "blue",
    label: "ATHLEAT Blue",
    description: "The original blue fitness identity.",
    Icon: Waves,
    swatches: ["#0B1424", "#14243A", "#268BFF"],
  },
  {
    value: "wellness",
    label: "Health & Wellness",
    description: "Soft greens, natural warmth, and calm clarity.",
    Icon: Leaf,
    swatches: ["#F9FBF8", "#C6DFC8", "#6FAF82", "#F6D784"],
  },
  {
    value: "dark",
    label: "Dark Mode",
    description: "A comfortable, low-light blue appearance.",
    Icon: Moon,
    swatches: ["#0B1424", "#14243A", "#55B8FF"],
  },
];

export function ThemeSwitcher() {
  const { preference, setPreference } = useTheme();

  return (
    <fieldset>
      <legend className="sr-only">Choose application theme</legend>
      <div className="grid gap-3 md:grid-cols-3">
        {options.map(({ value, label, description, Icon, swatches }) => {
          const selected = preference === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={selected}
              onClick={() => setPreference(value)}
              className={`group relative rounded-2xl border p-4 text-left outline-none transition-[border-color,background-color,box-shadow,transform] duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                selected
                  ? "border-primary bg-primary/5 shadow-md ring-1 ring-primary"
                  : "border-border bg-card hover:border-primary/60 hover:shadow-sm"
              }`}
            >
              <span className="flex items-start justify-between gap-3">
                <span className="flex items-center gap-2 font-semibold text-card-foreground">
                  <Icon aria-hidden="true" size={18} className="text-primary" />
                  {label}
                </span>
                {selected && (
                  <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check aria-hidden="true" size={15} />
                  </span>
                )}
              </span>
              <span className="mt-2 block min-h-10 text-sm leading-5 text-muted-foreground">
                {description}
              </span>
              <span
                aria-hidden="true"
                className="mt-4 flex h-10 items-center gap-1.5 rounded-lg border border-border bg-background px-2"
              >
                {swatches.map((color) => (
                  <span
                    key={color}
                    className="size-5 rounded-full border border-black/10"
                    style={{ backgroundColor: color }}
                  />
                ))}
                <span className="ml-auto h-5 w-12 rounded-md border border-black/10 bg-card" />
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
