import { describe, expect, it } from "vitest";

import { getWorkoutSetInputLoad, readWorkoutSetForm } from "./workout-set-form";

const set = {
  id: "00000000-0000-4000-8000-000000000004",
  updated_at: "2026-12-05T06:00:00.012345+00:00",
  load_lb: 123.456,
};

function form(load: string) {
  const fields = new FormData();
  fields.set("load", load);
  fields.set("repetitions", "8");
  fields.set("setType", "working");
  fields.set("notes", "Controlled");
  return fields;
}

describe("workout set form", () => {
  it("sends the displayed reps, type, notes and completion without rounding a stored load on save", () => {
    const displayed = getWorkoutSetInputLoad(set.load_lb, "kg");
    expect(readWorkoutSetForm(form(displayed), set, "kg", true)).toEqual({
      id: set.id, updatedAt: set.updated_at, repetitions: "8", load: undefined,
      unit: "kg", setType: "working", notes: "Controlled", completed: true,
    });
  });

  it("distinguishes explicitly clearing a load from leaving it unchanged", () => {
    expect(readWorkoutSetForm(form(""), set, "lb", true).load).toBe("");
    expect(readWorkoutSetForm(form(""), { ...set, load_lb: null }, "lb", false).load).toBeUndefined();
    expect(readWorkoutSetForm(form("0"), set, "lb", false).load).toBe("0");
  });

  it("produces a valid input string without locale thousands separators", () => {
    expect(getWorkoutSetInputLoad(1234.567, "lb")).toBe("1234.567");
  });
});
