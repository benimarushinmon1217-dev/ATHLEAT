import { describe, expect, it } from "vitest";

import {
  hasUnsavedRoutineChanges,
  getRoutineLoadInput,
  getRoutineLoadInputStep,
  routineLoadInputToPounds,
} from "@/features/workouts/routine-form";

describe("routine load inputs", () => {
  it.each([0.001, 1, 100, 123.456, 22046.226])(
    "preserves canonical %.3f lb across kg and lb display changes",
    (loadLb) => {
      const loadKg = getRoutineLoadInput(loadLb, "kg");
      const loadLbDisplayed = getRoutineLoadInput(loadLb, "lb");

      expect(loadLbDisplayed).toBe(loadLb);
      expect(loadKg).not.toBeNull();
      expect(routineLoadInputToPounds(loadKg, "kg")).toBe(loadLb);
      expect(routineLoadInputToPounds(loadLbDisplayed, "lb")).toBe(loadLb);
    },
  );

  it("keeps invalid drafts intact while changing the display unit", () => {
    expect(routineLoadInputToPounds(-1, "lb")).toBe(-1);
    expect(routineLoadInputToPounds(Number.NaN, "kg")).toBeNaN();
    expect(routineLoadInputToPounds(null, "lb")).toBeNull();
    expect(getRoutineLoadInput(-1, "kg")).toBe(-1);
    expect(getRoutineLoadInput(Number.NaN, "lb")).toBeNaN();
  });

  it("rounds newly entered fractional kilogram loads to canonical thousandth pounds", () => {
    expect(routineLoadInputToPounds(12.345, "kg")).toBe(27.216);
  });

  it("uses an input step that matches the precision needed for each unit", () => {
    expect(getRoutineLoadInputStep("kg")).toBe(0.0001);
    expect(getRoutineLoadInputStep("lb")).toBe(0.001);
  });
});

describe("routine draft change detection", () => {
  const baseline = {
    id: "routine-a",
    name: "Upper body",
    exercises: [{ exerciseId: "press", setCount: 3, repetitions: 8 }],
  };

  it("matches an unchanged loaded routine to its baseline", () => {
    expect(hasUnsavedRoutineChanges(baseline, baseline)).toBe(false);
  });

  it.each([
    { ...baseline, name: "Renamed routine" },
    { ...baseline, exercises: [{ exerciseId: "press", setCount: 4, repetitions: 8 }] },
    { ...baseline, id: undefined },
  ])("detects unsaved name, exercise, or edit-mode changes", (current) => {
    expect(hasUnsavedRoutineChanges(current, baseline)).toBe(true);
  });

  it("allows switching after the draft is restored to its loaded baseline", () => {
    const edited = { ...baseline, name: "Changed" };
    const restored = { ...edited, name: baseline.name };
    expect(hasUnsavedRoutineChanges(edited, baseline)).toBe(true);
    expect(hasUnsavedRoutineChanges(restored, baseline)).toBe(false);
  });
});
