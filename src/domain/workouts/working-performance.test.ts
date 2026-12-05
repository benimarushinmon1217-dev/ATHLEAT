import { describe, expect, it } from "vitest";

import type { WorkingSession } from "./progression";
import { getWorkingPerformance } from "./working-performance";

function session(workoutId: string, sets: WorkingSession["sets"], completedAt = 0): WorkingSession {
  return { workoutId, sets, completedAt, timezone: "Asia/Manila" };
}

describe("working-set performance", () => {
  it("keeps recorded sets, reps, volume, and estimated strength distinct", () => {
    const [row] = getWorkingPerformance([session("one", [
      { reps: 6, loadLb: 100 },
      { reps: 3, loadLb: 110 },
      { reps: 12, loadLb: null },
    ])]);
    expect(row).toMatchObject({
      workoutId: "one",
      timezone: "Asia/Manila",
      setCount: 3,
      repetitions: 21,
      volumeLb: 930,
      heaviestSet: { reps: 3, loadLb: 110 },
      improvedSet: false,
    });
    expect(row.estimatedMaxLb).toBeCloseTo(121);
  });

  it("distinguishes unsupported estimates and absent external loads from recorded zero", () => {
    const [bodyweight, zero, single, highRep] = getWorkingPerformance([
      session("bodyweight", [{ reps: 12, loadLb: null }]),
      session("zero", [{ reps: 10, loadLb: 0 }]),
      session("single", [{ reps: 1, loadLb: 120 }]),
      session("highRep", [{ reps: 11, loadLb: 80 }]),
    ]);
    expect(bodyweight).toMatchObject({ volumeLb: null, heaviestSet: null, estimatedMaxLb: null });
    expect(zero).toMatchObject({ volumeLb: 0, heaviestSet: { reps: 10, loadLb: 0 }, estimatedMaxLb: null });
    expect(single.estimatedMaxLb).toBeNull();
    expect(highRep.estimatedMaxLb).toBeNull();
  });

  it("marks only genuine improvements after a baseline within the supplied period", () => {
    const efforts = [
      { reps: 12, loadLb: null },
      { reps: 6, loadLb: 100 },
      { reps: 6, loadLb: 100 },
      { reps: 7, loadLb: 100 },
      { reps: 20, loadLb: 80 },
      { reps: 1, loadLb: 105 },
    ];
    const rows = getWorkingPerformance(efforts.map((effort, index) => session(String(index), [effort], index)));
    expect(rows.map(({ improvedSet }) => improvedSet)).toEqual([false, false, false, true, false, true]);
  });

  it("does not let malformed repetitions or loads become a period best", () => {
    const [row] = getWorkingPerformance([session("one", [
      { reps: -2, loadLb: 1000 },
      { reps: 6, loadLb: Infinity },
      { reps: 6, loadLb: -100 },
      { reps: 2, loadLb: 100 },
    ])]);
    expect(row.volumeLb).toBe(200);
    expect(row.heaviestSet).toEqual({ reps: 2, loadLb: 100 });
    expect(row.estimatedMaxLb).toBeCloseTo(106.67);
  });
});
