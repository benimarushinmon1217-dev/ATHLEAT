"use client";

import { useState } from "react";

export type ChartPoint = {
  date: string;
  value: number | null;
  target?: number | null;
};

function dayLabel(date: string) {
  const parsed = new Date(`${date}T12:00:00`);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(parsed);
}

function niceMax(values: number[]) {
  const maximum = Math.max(...values, 1);
  return maximum * 1.1;
}

export function ProgressLineChart({
  title,
  description,
  points,
  color = "var(--chart-primary)",
  valueLabel,
  targetLabel,
  emptyMessage,
  minPoints = 1,
  rangeStart,
  rangeEnd,
}: {
  title: string;
  description: string;
  points: ChartPoint[];
  color?: string;
  valueLabel: string;
  targetLabel?: string;
  emptyMessage: string;
  minPoints?: number;
  rangeStart?: string;
  rangeEnd?: string;
}) {
  const [activePoint, setActivePoint] = useState<number | null>(null);
  const firstDate = rangeStart ?? points[0]?.date;
  const lastDate = rangeEnd ?? points.at(-1)?.date;
  const firstTime = firstDate ? Date.parse(`${firstDate}T12:00:00Z`) : 0;
  const lastTime = lastDate ? Date.parse(`${lastDate}T12:00:00Z`) : firstTime;
  const timeSpan = lastTime - firstTime;
  const chartPoints = points.map((point) => ({
    ...point,
    x:
      timeSpan <= 0
        ? 412
        : 52 +
          ((Date.parse(`${point.date}T12:00:00Z`) - firstTime) / timeSpan) *
            720,
  }));
  const values = points.flatMap((point) =>
    point.value === null ? [] : [point.value],
  );
  const targetValues = points.flatMap((point) =>
    point.target == null ? [] : [point.target],
  );
  const max = niceMax([...values, ...targetValues]);
  const y = (value: number) => 220 - (value / max) * 190;
  const segments: string[] = [];
  let segment = "";
  const targetSegments: string[] = [];
  let targetSegment = "";
  for (const point of chartPoints) {
    if (point.value === null || !Number.isFinite(point.value)) {
      if (segment) segments.push(segment);
      segment = "";
    } else {
      segment += `${segment ? " " : ""}${point.x},${y(point.value)}`;
    }
    if (point.target == null || !Number.isFinite(point.target)) {
      if (targetSegment) targetSegments.push(targetSegment);
      targetSegment = "";
    } else {
      targetSegment += `${targetSegment ? " " : ""}${point.x},${y(point.target)}`;
    }
  }
  if (segment) segments.push(segment);
  if (targetSegment) targetSegments.push(targetSegment);
  const labelIndexes = new Set(
    points.length < 6
      ? points.map((_, index) => index)
      : [
          0,
          Math.floor((points.length - 1) / 4),
          Math.floor((points.length - 1) / 2),
          Math.floor(((points.length - 1) * 3) / 4),
          points.length - 1,
        ],
  );

  return (
    <section className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4">
        <h3 className="font-semibold text-midnight">{title}</h3>
        <p className="mt-1 text-xs text-slate-600">{description}</p>
      </div>
      {values.length < minPoints ? (
        <div className="flex min-h-56 items-center justify-center rounded-xl bg-cloud px-5 text-center text-sm text-slate-600">
          {emptyMessage}
        </div>
      ) : (
        <>
          <div className="relative">
            {activePoint !== null && chartPoints[activePoint] && (
              <div
                role="status"
                className="pointer-events-none absolute right-2 top-1 z-10 rounded-lg border border-blue-100 bg-white px-3 py-2 text-xs shadow-md"
              >
                <span className="font-semibold text-midnight">
                  {dayLabel(chartPoints[activePoint].date)}
                </span>
                <span className="ml-2 text-deep-ocean">
                  {chartPoints[activePoint].value === null
                    ? "No recorded data"
                    : `${chartPoints[activePoint].value!.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${valueLabel}`}
                </span>
                {chartPoints[activePoint].target != null && targetLabel && (
                  <span className="ml-2 text-slate-500">
                    Target {chartPoints[activePoint].target!.toLocaleString("en-US")} {targetLabel}
                  </span>
                )}
              </div>
            )}
            <svg
              viewBox="0 0 800 270"
              role="img"
              aria-label={`${title}. ${description}`}
              className="h-56 w-full overflow-visible"
            >
              <title>{title}</title>
              <desc>{description}</desc>
              {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
                const yPos = 220 - fraction * 190;
                return (
                  <g key={fraction}>
                    <line
                      x1="52"
                      x2="772"
                      y1={yPos}
                      y2={yPos}
                      stroke="var(--chart-grid)"
                      strokeDasharray="3 5"
                    />
                    <text
                      x="44"
                      y={yPos + 4}
                      textAnchor="end"
                      className="fill-slate-500 text-[10px]"
                    >
                      {Math.round(max * fraction).toLocaleString("en-US")}
                    </text>
                  </g>
                );
              })}
              {targetSegments.map((pointsPath, index) => (
                <polyline
                  key={`target:${index}`}
                  points={pointsPath}
                  fill="none"
                  stroke="var(--athleat-slate)"
                  strokeDasharray="7 5"
                  strokeWidth="2"
                />
              ))}
              {segments.map((pointsPath, index) => (
                <polyline
                  key={index}
                  points={pointsPath}
                  fill="none"
                  stroke={color}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
              {chartPoints.map((point, index) => (
                <g
                  key={`${point.date}:${index}`}
                  onMouseEnter={() => setActivePoint(index)}
                  onMouseLeave={() => setActivePoint(null)}
                  onFocus={() => setActivePoint(index)}
                  onBlur={() => setActivePoint(null)}
                >
                  {point.value !== null && Number.isFinite(point.value) && (
                    <circle
                      cx={point.x}
                      cy={y(point.value)}
                      r={activePoint === index ? 6 : 4}
                      fill="white"
                      stroke={color}
                      strokeWidth="3"
                    />
                  )}
                  {labelIndexes.has(index) && (
                    <text
                      x={point.x}
                      y="250"
                      textAnchor="middle"
                      className="fill-slate-500 text-[10px]"
                    >
                      {dayLabel(point.date)}
                    </text>
                  )}
                  <rect
                    x={point.x - 8}
                    y="20"
                    width="16"
                    height="208"
                    fill="transparent"
                    tabIndex={0}
                    role="button"
                    aria-label={`${dayLabel(point.date)}: ${
                      point.value === null
                        ? "no recorded data"
                        : `${point.value} ${valueLabel}`
                    }`}
                    className="cursor-crosshair outline-none focus:fill-electric/10"
                  />
                </g>
              ))}
            </svg>
          </div>
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-2">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} />
              {valueLabel}
            </span>
            {targetValues.length > 0 && targetLabel && (
              <span className="inline-flex items-center gap-2">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-400" />
                {targetLabel}
              </span>
            )}
          </div>
        </>
      )}
    </section>
  );
}

export function ExerciseProgressionChart({
  progression,
  weightUnit,
  rangeStart,
  rangeEnd,
}: {
  progression: Array<{
    key: string;
    name: string;
    date: string;
    bestLoadLb: number | null;
  }>;
  weightUnit: string;
  rangeStart?: string;
  rangeEnd?: string;
}) {
  const exercises = [...new Map(
    progression.map((point) => [point.key, point.name]),
  )].map(([key, name]) => ({ key, name }));
  const [selectedKey, setSelectedKey] = useState(exercises[0]?.key ?? "");
  const selectedExercise =
    exercises.find((exercise) => exercise.key === selectedKey) ?? exercises[0];
  const points = progression
    .filter((point) => point.key === selectedExercise?.key)
    .map((point) => ({
      date: point.date.slice(0, 10),
      value: point.bestLoadLb,
    }));

  if (!selectedExercise) {
    return (
      <p className="mt-2 rounded-xl bg-cloud p-4 text-sm text-slate-600">
        Complete recorded working sets to see exercise progression.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {exercises.length > 1 && (
        <label className="block max-w-sm text-sm font-medium text-midnight">
          Select an exercise
          <select
            value={selectedExercise.key}
            onChange={(event) => setSelectedKey(event.currentTarget.value)}
            className="mt-1 min-h-11 w-full rounded-xl border border-blue-100 bg-white px-3 text-sm text-midnight outline-none focus:border-electric focus:ring-4 focus:ring-electric/10"
          >
            {exercises.map((exercise) => (
              <option key={exercise.key} value={exercise.key}>
                {exercise.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <ProgressLineChart
        title={`${selectedExercise.name} progression`}
        description={`Highest recorded completed working-set load per session in ${weightUnit}. Bodyweight sets are not assigned an external-load personal record.`}
        points={points}
        valueLabel={weightUnit}
        emptyMessage="No external-load progression is available for this exercise."
        minPoints={2}
        rangeStart={rangeStart}
        rangeEnd={rangeEnd}
      />
    </div>
  );
}

export function ProgressMacroChart({
  days,
}: {
  days: Array<{
    date: string;
    proteinG: number | null;
    carbohydratesG: number | null;
    fatG: number | null;
  }>;
}) {
  const completeDays = days
    .filter(
      (day) =>
        day.proteinG !== null &&
        day.carbohydratesG !== null &&
        day.fatG !== null,
    )
    .slice(-14);
  const displayedDays = [...completeDays].reverse();

  return (
    <section className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4">
        <h3 className="font-semibold text-midnight">Daily macro breakdown</h3>
        <p className="mt-1 text-xs text-slate-600">
          Logged days with complete protein, carbohydrate, and fat data. Showing
          the latest 14 days with complete totals.
        </p>
      </div>
      {displayedDays.length ? (
        <>
          <div className="space-y-3">
            {displayedDays.map((day) => {
              const protein = day.proteinG!;
              const carbohydrates = day.carbohydratesG!;
              const fat = day.fatG!;
              const total = protein + carbohydrates + fat;
              const proteinWidth = total > 0 ? (protein / total) * 100 : 0;
              const carbohydratesWidth =
                total > 0 ? (carbohydrates / total) * 100 : 0;
              const fatWidth = total > 0 ? (fat / total) * 100 : 0;
              return (
                <div key={day.date}>
                  <div className="mb-1 flex justify-between gap-3 text-xs text-slate-600">
                    <span>{dayLabel(day.date)}</span>
                    <span>{total.toLocaleString("en-US", { maximumFractionDigits: 0 })} g</span>
                  </div>
                  <div
                    className="flex h-3 overflow-hidden rounded-full bg-cloud"
                    role="img"
                    aria-label={`${dayLabel(day.date)} macros: ${protein} grams protein, ${carbohydrates} grams carbohydrates, ${fat} grams fat`}
                    title={`${dayLabel(day.date)}: ${protein} g protein, ${carbohydrates} g carbohydrates, ${fat} g fat`}
                  >
                    <span
                      style={{
                        width: `${proteinWidth}%`,
                        backgroundColor: "var(--chart-primary)",
                      }}
                    />
                    <span
                      style={{
                        width: `${carbohydratesWidth}%`,
                        backgroundColor: "var(--chart-accent)",
                      }}
                    />
                    <span
                      style={{
                        width: `${fatWidth}%`,
                        backgroundColor: "var(--positive)",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600">
            {[
              ["var(--chart-primary)", "Protein"],
              ["var(--chart-accent)", "Carbohydrates"],
              ["var(--positive)", "Fat"],
            ].map(([color, label]) => (
              <span key={label} className="inline-flex items-center gap-2">
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: color }}
                />
                {label}
              </span>
            ))}
          </div>
        </>
      ) : (
        <div className="flex min-h-40 items-center justify-center rounded-xl bg-cloud px-5 text-center text-sm text-slate-600">
          Complete macro totals from logged meals to see the breakdown.
        </div>
      )}
    </section>
  );
}
