import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const schema = readFileSync(
  "supabase/migrations/20261106194000_workout_tracking.sql",
  "utf8",
);
const seed = readFileSync(
  "supabase/migrations/20261205013000_expand_exercise_catalog.sql",
  "utf8",
);

const expectedSlugs = [
  "incline-dumbbell-press",
  "machine-chest-press",
  "pull-up",
  "chest-supported-dumbbell-row",
  "cable-reverse-fly",
  "dumbbell-hammer-curl",
  "overhead-cable-triceps-extension",
  "bulgarian-split-squat",
  "seated-leg-curl",
  "cable-pull-through",
  "seated-calf-raise",
  "band-pallof-press",
  "dumbbell-thruster",
  "conventional-deadlift",
];

describe("exercise catalog seed migration contract", () => {
  it("keeps the complete set of new exercise slugs unique", () => {
    const slugs = [...seed.matchAll(/^\s*\('([^']+)'/gm)].map((match) => match[1]);

    expect(slugs).toEqual(expectedSlugs);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("targets the unique slug for rerunnable seed insertion", () => {
    expect(schema).toMatch(/slug text not null unique/i);
    expect(seed).toMatch(/insert into public\.exercise_library\s*\([\s\S]*?\)\s*values/i);
    expect(seed).toMatch(/on conflict \(slug\) do nothing\s*;/i);
  });
});
