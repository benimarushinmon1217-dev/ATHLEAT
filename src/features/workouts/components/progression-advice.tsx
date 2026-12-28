"use client";

import { useState } from "react";

import { evaluateProgression, type ProgressionStrategy, type WorkingSession } from "@/domain/workouts/progression";

const messages: Record<ReturnType<typeof evaluateProgression>, string> = {
  pain: "Confirm whether this exercise causes pain before viewing a suggestion.",
  manual: "You manage progression for this exercise.",
  insufficient: "Log three recent sessions with the same recorded load and number of completed working sets before making a comparison.",
  hold: "Keep your current setup. The recent sessions do not support a load increase.",
  recovery: "Working-set reps declined across three comparable sessions. Review fatigue and recovery before progressing.",
  more_reps: "If the current work feels manageable, consider adding a repetition while keeping the same load.",
  consider_load: "You met the rep target across three comparable sessions. If the sets still feel manageable and your technique is steady, consider the smallest available load increase.",
};

export function ProgressionAdvice({ sessions, historyIncomplete }: {
  sessions: WorkingSession[];
  historyIncomplete: boolean;
}) {
  const [strategy, setStrategy] = useState<ProgressionStrategy>("double");
  const [target, setTarget] = useState("12");
  const [minimum, setMinimum] = useState("8");
  const [pain, setPain] = useState<"unknown" | "absent" | "present">("unknown");
  const result = evaluateProgression(sessions, { strategy, targetReps: Number(target), minimumReps: Number(minimum), pain });
  const validTarget = Number.isInteger(Number(target)) && Number(target) >= 1 && Number(target) <= 30 &&
    (strategy !== "double" || (Number.isInteger(Number(minimum)) && Number(minimum) >= 1 && Number(minimum) < Number(target)));
  const fieldClass = "min-h-11 rounded-lg border border-input bg-background px-2 text-foreground";
  const message = getProgressionAdviceMessage({
    strategy,
    pain,
    validTarget,
    historyIncomplete,
    result,
  });

  return (
    <details className="mt-4 border-t border-border pt-3 text-sm">
      <summary className="min-h-11 cursor-pointer py-2 font-medium text-foreground">Progression suggestion</summary>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-muted-foreground">
          Strategy
          <select className={fieldClass} value={strategy} onChange={(event) => setStrategy(event.target.value as ProgressionStrategy)}>
            <option value="double">Double progression</option>
            <option value="fixed_reps">Fixed rep target</option>
            <option value="fixed_load">Fixed load</option>
            <option value="manual">User managed</option>
          </select>
        </label>
        {strategy !== "manual" && (
          <>
            {strategy === "double" && (
              <label className="grid gap-1 text-muted-foreground">
                Lower rep target
                <input className={fieldClass} type="number" min={1} max={29} value={minimum} onChange={(event) => setMinimum(event.target.value)} />
              </label>
            )}
            <label className="grid gap-1 text-muted-foreground">
              {strategy === "double" ? "Upper rep target" : "Rep target"}
              <input className={fieldClass} type="number" min={1} max={30} value={target} onChange={(event) => setTarget(event.target.value)} />
            </label>
            <label className="grid gap-1 text-muted-foreground sm:col-span-2">
              Are you experiencing pain with this exercise?
              <select className={fieldClass} value={pain} onChange={(event) => setPain(event.target.value as typeof pain)}>
                <option value="unknown">Choose an answer</option>
                <option value="absent">No</option>
                <option value="present">Yes or unsure</option>
              </select>
            </label>
          </>
        )}
      </div>
      <p className="mt-3 text-foreground" aria-live="polite">
        {message}
      </p>
    </details>
  );
}

export function getProgressionAdviceMessage({
  strategy,
  pain,
  validTarget,
  historyIncomplete,
  result,
}: {
  strategy: ProgressionStrategy;
  pain: "unknown" | "absent" | "present";
  validTarget: boolean;
  historyIncomplete: boolean;
  result: ReturnType<typeof evaluateProgression>;
}) {
  if (pain === "present") return "Progression suggestions are paused for this exercise.";
  if (strategy === "manual") return messages.manual;
  if (!validTarget) return "Enter valid repetition targets.";
  if (historyIncomplete) return "Historical progression data could not be fully verified. This suggestion may be incomplete.";
  return messages[result];
}
