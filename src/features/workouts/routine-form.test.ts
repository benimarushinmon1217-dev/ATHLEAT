import { describe, expect, it } from "vitest";

import {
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
