import { describe, expect, it } from "vitest";

import { getRestSecondsRemaining, getResumedRestEndTimestamp } from "./calculations";
import { parseRestTimer, pauseRestTimer } from "./rest-timer";

describe("saved rest timers", () => {
  it("restores a running timer against its original deadline after navigation", () => {
    const state = parseRestTimer('{"phase":"running","durationSeconds":60,"endsAt":70000}');
    expect(state).toEqual({ phase: "running", durationSeconds: 60, endsAt: 70000 });
    if (state?.phase !== "running") throw new Error("Expected running timer.");
    expect(getRestSecondsRemaining(state.endsAt, 42000)).toBe(28);
    expect(getRestSecondsRemaining(state.endsAt, 120000)).toBe(0);
  });

  it("keeps paused time constant and resumes with a new deadline", () => {
    const paused = pauseRestTimer({ phase: "running", durationSeconds: 60, endsAt: 70000 }, 40000);
    const restored = parseRestTimer(JSON.stringify(paused));
    expect(restored).toEqual({ phase: "paused", durationSeconds: 60, remainingMs: 30000 });
    if (restored?.phase !== "paused") throw new Error("Expected paused timer.");
    expect(getResumedRestEndTimestamp(restored.remainingMs, 130000)).toBe(160000);
  });

  it("treats a timer that elapses before pause as finished", () => {
    expect(pauseRestTimer({ phase: "running", durationSeconds: 60, endsAt: 70000 }, 70000)).toEqual({ phase: "finished", durationSeconds: 60 });
  });

  it.each([
    null, "broken", "null", "{}", '{"phase":"running","durationSeconds":601,"endsAt":70000}',
    '{"phase":"running","durationSeconds":60,"endsAt":-1}',
    '{"phase":"paused","durationSeconds":60,"remainingMs":70000}',
  ])("ignores malformed or out-of-range state %s", (raw) => {
    expect(parseRestTimer(raw)).toBeNull();
  });
});
