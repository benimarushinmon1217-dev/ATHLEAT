import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { finishWorkoutRest, startWorkoutRest, writeWorkoutRest } from "./rest-timer-store";

const storage = new Map<string, string>();

describe("workout rest timer store", () => {
  beforeEach(() => {
    storage.clear();
    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      },
      dispatchEvent: vi.fn(),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("stores absolute deadlines separately per workout and can clear just the finished workout", () => {
    startWorkoutRest("first", 90, 1000);
    startWorkoutRest("second", 60, 2000);
    expect(JSON.parse(storage.get("athleat:rest:first")!)).toEqual({ phase: "running", durationSeconds: 90, endsAt: 91000 });
    writeWorkoutRest("first", null);
    expect(storage.has("athleat:rest:first")).toBe(false);
    expect(storage.has("athleat:rest:second")).toBe(true);
  });

  it("does not let an older countdown overwrite a replacement timer", () => {
    startWorkoutRest("first", 90, 1000);
    startWorkoutRest("first", 60, 90000);
    finishWorkoutRest("first", 91000);
    expect(JSON.parse(storage.get("athleat:rest:first")!)).toEqual({ phase: "running", durationSeconds: 60, endsAt: 150000 });
    finishWorkoutRest("first", 150000);
    expect(JSON.parse(storage.get("athleat:rest:first")!)).toEqual({ phase: "finished", durationSeconds: 60 });
  });

  it("restores a running timer from session storage after store reinitialization", async () => {
    startWorkoutRest("first", 90, 1000);
    vi.resetModules();

    const restoredStore = await import("./rest-timer-store");
    restoredStore.finishWorkoutRest("first", 91000);

    expect(JSON.parse(storage.get("athleat:rest:first")!)).toEqual({
      phase: "finished",
      durationSeconds: 90,
    });
  });

  it("keeps a timer usable when browser session storage throws", () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: () => { throw new Error("storage unavailable"); },
        setItem: () => { throw new Error("storage unavailable"); },
        removeItem: () => { throw new Error("storage unavailable"); },
      },
      dispatchEvent,
    });

    startWorkoutRest("blocked-storage", 60, 1_000);
    finishWorkoutRest("blocked-storage", 61_000);
    finishWorkoutRest("blocked-storage", 61_000);

    expect(dispatchEvent).toHaveBeenCalledTimes(2);
    writeWorkoutRest("blocked-storage", null);
  });
});
