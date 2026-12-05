import type { WorkingSession } from "./progression";

type LoadedSet = { reps: number; loadLb: number };

export type WorkingPerformance = {
  workoutId: string;
  timezone: string;
  completedAt: number;
  setCount: number;
  repetitions: number;
  volumeLb: number | null;
  heaviestSet: LoadedSet | null;
  estimatedMaxLb: number | null;
  improvedSet: boolean;
};

function isHeavierSet(candidate: LoadedSet, previous: LoadedSet) {
  return candidate.loadLb > previous.loadLb ||
    (candidate.loadLb === previous.loadLb && candidate.reps > previous.reps);
}

export function getWorkingPerformance(sessions: readonly WorkingSession[]): WorkingPerformance[] {
  let bestPrior: LoadedSet | null = null;
  return sessions.map(({ workoutId, timezone, completedAt, sets }) => {
    let heaviestSet: LoadedSet | null = null;
    let volumeLb: number | null = null;
    let estimatedMaxLb: number | null = null;
    let repetitions = 0;
    let setCount = 0;
    for (const { reps, loadLb } of sets) {
      if (!Number.isInteger(reps) || reps < 1) continue;
      repetitions += reps;
      setCount += 1;
      if (loadLb === null || !Number.isFinite(loadLb) || loadLb < 0) continue;
      volumeLb = (volumeLb ?? 0) + reps * loadLb;
      const candidate = { reps, loadLb };
      if (!heaviestSet || isHeavierSet(candidate, heaviestSet)) heaviestSet = candidate;
      if (loadLb > 0 && reps >= 2 && reps <= 10) {
        const estimate = loadLb * (1 + reps / 30);
        estimatedMaxLb = Math.max(estimatedMaxLb ?? estimate, estimate);
      }
    }

    const improvedSet = Boolean(heaviestSet && bestPrior && isHeavierSet(heaviestSet, bestPrior));
    if (heaviestSet && heaviestSet.loadLb > 0 && (!bestPrior || improvedSet)) bestPrior = heaviestSet;
    return { workoutId, timezone, completedAt, setCount, repetitions, volumeLb, heaviestSet, estimatedMaxLb, improvedSet };
  });
}
