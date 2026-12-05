"use client";

import { useState } from "react";

import type { MuscleTraining, SecondaryMuscleTraining } from "@/domain/progress/analytics";
import { getVolumeInUnit } from "@/domain/workouts/calculations";
import { muscleGroups, type MuscleGroup, type WeightUnit } from "@/domain/workouts/types";
import { addCalendarDays } from "@/lib/dates/local-date";

type Region = { muscle: MuscleGroup; path: string };

const sharedRegions: Region[] = [
  { muscle: "shoulders", path: "M46 49 Q29 47 24 64 L39 70 Z M74 49 Q91 47 96 64 L81 70 Z" },
  { muscle: "forearms", path: "M24 92 L36 95 L31 122 L17 121 Z M96 92 L84 95 L89 122 L103 121 Z" },
];

const frontRegions: Region[] = [
  { muscle: "chest", path: "M46 52 Q60 48 74 52 L80 71 Q60 83 40 71 Z" },
  { muscle: "biceps", path: "M24 68 L38 74 L36 91 L24 88 Z M96 68 L82 74 L84 91 L96 88 Z" },
  { muscle: "core", path: "M42 76 Q60 87 78 76 L74 110 Q60 124 46 110 Z" },
  { muscle: "quadriceps", path: "M44 117 L58 129 L55 168 L39 165 Z M76 117 L62 129 L65 168 L81 165 Z" },
  { muscle: "calves", path: "M40 174 L54 176 L50 212 L40 212 Z M80 174 L66 176 L70 212 L80 212 Z" },
];

const backRegions: Region[] = [
  { muscle: "back", path: "M46 50 Q60 46 74 50 L80 69 L74 105 L46 105 L40 69 Z" },
  { muscle: "triceps", path: "M24 68 L38 74 L36 91 L24 88 Z M96 68 L82 74 L84 91 L96 88 Z" },
  { muscle: "glutes", path: "M46 108 L74 108 L80 126 Q60 144 40 126 Z" },
  { muscle: "hamstrings", path: "M41 131 L58 140 L55 168 L39 165 Z M79 131 L62 140 L65 168 L81 165 Z" },
  { muscle: "calves", path: "M39 175 L54 175 L52 195 L47 212 L40 212 Z M81 175 L66 175 L68 195 L73 212 L80 212 Z" },
];

const formatNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

export function MuscleTrainingPanel({
  training,
  secondaryTraining,
  unit,
  rangeEnd,
}: {
  training: MuscleTraining[];
  secondaryTraining: SecondaryMuscleTraining[];
  unit: WeightUnit;
  rangeEnd: string;
}) {
  const [selected, setSelected] = useState<MuscleGroup | null>(null);
  const muscle = selected ?? training[0]?.muscle ?? secondaryTraining[0]?.muscle ?? "chest";
  const displayed = training.find((entry) => entry.muscle === muscle)?.sessions ?? [];
  const displayedSecondary =
    secondaryTraining.find((entry) => entry.muscle === muscle)?.sessions ?? [];
  const weekDay = new Date(`${rangeEnd}T00:00:00Z`).getUTCDay();
  const weekStart = addCalendarDays(rangeEnd, -((weekDay + 6) % 7));
  const weeklyRows = muscleGroups.map((group) => {
    const sessions = training.find((entry) => entry.muscle === group)?.sessions ?? [];
    const thisWeek = sessions.filter(({ date }) => date >= weekStart);
    return {
      muscle: group,
      sessions: thisWeek.length,
      sets: thisWeek.reduce((sum, session) => sum + session.sets, 0),
    };
  });
  const weekSetCount = new Map(weeklyRows.map((row) => [row.muscle, row.sets]));
  const totalVolume = displayed.reduce((sum, session) => sum + session.volumeLbReps, 0);

  function bodyMap(title: string, regions: Region[]) {
    return (
      <figure className="flex flex-col items-center rounded-xl bg-cloud p-3">
        <svg viewBox="0 0 120 230" className="h-52 w-auto" aria-hidden="true">
          <ellipse cx="60" cy="26" rx="15" ry="19" fill="var(--border)" />
          <path
            d="M52 41 L68 41 L74 47 Q94 42 99 65 L107 121 Q110 133 100 135 L90 130 L80 92 L77 107 L83 164 L82 210 L90 219 L71 223 L66 213 L64 177 L60 140 L56 177 L54 213 L49 223 L30 219 L38 210 L37 164 L43 107 L40 92 L30 130 L20 135 Q10 133 13 121 L21 65 Q26 42 46 47 Z"
            fill="var(--border)"
          />
          {[...sharedRegions, ...regions].map(({ muscle: group, path }) => (
            <path
              key={group}
              d={path}
              fill={(weekSetCount.get(group) ?? 0) > 0 ? "var(--chart-primary)" : "var(--card)"}
              stroke={group === muscle ? "var(--foreground)" : "var(--border)"}
              strokeWidth={group === muscle ? 2.5 : 1}
            />
          ))}
        </svg>
        <figcaption className="mt-1 text-sm font-medium text-foreground">{title}</figcaption>
      </figure>
    );
  }

  return (
    <div className="mt-5 space-y-5">
      <p className="text-sm text-muted-foreground">
        Filled regions show primary muscles with completed sets since {weekStart}, within the selected range.
        The outline shows the selected muscle. Counts describe recorded training exposure.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {bodyMap("Front", frontRegions)}
        {bodyMap("Back", backRegions)}
      </div>
      <div>
        <h3 className="text-sm font-semibold text-foreground">Weekly distribution</h3>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {weeklyRows.map((row) => (
            <button
              key={row.muscle}
              type="button"
              aria-pressed={row.muscle === muscle}
              onClick={() => setSelected(row.muscle)}
              className="min-h-12 rounded-xl border border-border bg-card px-3 py-2 text-left text-sm aria-pressed:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="block font-medium capitalize text-foreground">{row.muscle}</span>
              <span className="block text-xs text-muted-foreground">
                {row.sessions} {row.sessions === 1 ? "workout" : "workouts"} · {row.sets} {row.sets === 1 ? "set" : "sets"}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite">
        <h3 className="text-sm font-semibold text-foreground">
          <span className="capitalize">{muscle}</span> primary training history
        </h3>
        {displayed.length ? (
          <>
            <p className="mt-1 text-sm text-muted-foreground">
              {displayed.length} {displayed.length === 1 ? "workout" : "workouts"} ·{" "}
              {formatNumber.format(getVolumeInUnit(totalVolume, unit))} {unit}·reps external-load volume
            </p>
            <ul className="mt-2 max-h-64 divide-y divide-border overflow-auto rounded-xl border border-border px-3">
              {displayed.map((session) => (
                <li key={session.workoutId} className="flex flex-wrap justify-between gap-x-3 py-2 text-sm">
                  <span className="font-medium text-foreground">{session.workoutName}</span>
                  <span className="text-muted-foreground">
                    {session.date} · {session.sets} {session.sets === 1 ? "set" : "sets"} ·{" "}
                    {formatNumber.format(getVolumeInUnit(session.volumeLbReps, unit))} {unit}·reps
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-2 rounded-xl bg-cloud p-3 text-sm text-muted-foreground">
            No primary-muscle sets recorded for this group in the selected range.
          </p>
        )}
        <h3 className="mt-4 text-sm font-semibold text-foreground">
          <span className="capitalize">{muscle}</span> secondary involvement
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Counts use the secondary muscle mappings saved with each exercise. Older workouts may have unknown mappings.
        </p>
        {displayedSecondary.length ? (
          <ul className="mt-2 max-h-64 divide-y divide-border overflow-auto rounded-xl border border-border px-3">
            {displayedSecondary.map((session) => (
              <li key={session.workoutId} className="flex flex-wrap justify-between gap-x-3 py-2 text-sm">
                <span className="font-medium text-foreground">{session.workoutName}</span>
                <span className="text-muted-foreground">
                  {session.date} · {session.sets} {session.sets === 1 ? "set" : "sets"} with secondary involvement
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 rounded-xl bg-cloud p-3 text-sm text-muted-foreground">
            No known secondary involvement recorded for this group in the selected range.
          </p>
        )}
      </div>
    </div>
  );
}
