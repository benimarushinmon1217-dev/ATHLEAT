"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

import { getRestEndTimestamp } from "@/domain/workouts/calculations";
import { parseRestTimer, type RestTimerState } from "@/domain/workouts/rest-timer";

const eventName = "athleat:workout-rest";
const fallback = new Map<string, string | null>();
const timerKey = (workoutId: string) => `athleat:rest:${workoutId}`;
const serverSnapshot = () => null;

function subscribe(listener: () => void) {
  window.addEventListener(eventName, listener);
  return () => window.removeEventListener(eventName, listener);
}

function readWorkoutRest(workoutId: string) {
  const key = timerKey(workoutId);
  if (fallback.has(key)) return fallback.get(key) ?? null;
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeWorkoutRest(workoutId: string, timer: RestTimerState | null) {
  const key = timerKey(workoutId);
  const value = timer ? JSON.stringify(timer) : null;
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, value);
    fallback.delete(key);
  } catch {
    fallback.set(key, value);
  }
  window.dispatchEvent(new Event(eventName));
}

export function startWorkoutRest(workoutId: string, durationSeconds: number, now: number) {
  writeWorkoutRest(workoutId, {
    phase: "running",
    durationSeconds,
    endsAt: getRestEndTimestamp(durationSeconds, now),
  });
}

export function finishWorkoutRest(workoutId: string, expectedDeadline: number) {
  const timer = parseRestTimer(readWorkoutRest(workoutId));
  if (timer?.phase !== "running" || timer.endsAt !== expectedDeadline) return;
  writeWorkoutRest(workoutId, { phase: "finished", durationSeconds: timer.durationSeconds });
}

export function useWorkoutRest(workoutId: string) {
  const getSnapshot = useCallback(() => readWorkoutRest(workoutId), [workoutId]);
  const raw = useSyncExternalStore(subscribe, getSnapshot, serverSnapshot);
  return useMemo(() => parseRestTimer(raw), [raw]);
}
