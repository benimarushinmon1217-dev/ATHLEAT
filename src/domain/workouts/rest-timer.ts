export type RestTimerState =
  | { phase: "running"; durationSeconds: number; endsAt: number }
  | { phase: "paused"; durationSeconds: number; remainingMs: number }
  | { phase: "finished"; durationSeconds: number };

export function isValidRestDuration(seconds: number) {
  return Number.isInteger(seconds) && seconds >= 15 && seconds <= 600;
}

export function parseRestTimer(raw: string | null): RestTimerState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<RestTimerState> | null;
    if (!value || typeof value.durationSeconds !== "number" || !isValidRestDuration(value.durationSeconds)) return null;
    if (value.phase === "running" && typeof value.endsAt === "number" && Number.isSafeInteger(value.endsAt) && value.endsAt > 0) {
      return { phase: "running", durationSeconds: value.durationSeconds, endsAt: value.endsAt };
    }
    if (value.phase === "paused" && typeof value.remainingMs === "number" && Number.isSafeInteger(value.remainingMs) && value.remainingMs > 0 && value.remainingMs <= value.durationSeconds * 1000) {
      return { phase: "paused", durationSeconds: value.durationSeconds, remainingMs: value.remainingMs };
    }
    if (value.phase === "finished") {
      return { phase: "finished", durationSeconds: value.durationSeconds };
    }
  } catch {
    // An old or damaged browser record can be discarded.
  }
  return null;
}

export function pauseRestTimer(state: Extract<RestTimerState, { phase: "running" }>, now: number): RestTimerState {
  if (state.endsAt <= now) return { phase: "finished", durationSeconds: state.durationSeconds };
  return {
    phase: "paused",
    durationSeconds: state.durationSeconds,
    remainingMs: Math.min(state.endsAt - now, state.durationSeconds * 1000),
  };
}
