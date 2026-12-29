"use client";

import { useState } from "react";

import type { summarizePeriodReport } from "@/domain/progress/period-report";
import { getLoadInUnit, getVolumeInUnit } from "@/domain/workouts/calculations";
import type { WeightUnit } from "@/domain/workouts/types";
import { kilogramsToWeight } from "@/lib/units/conversions";

type Report = ReturnType<typeof summarizePeriodReport>;

const formatNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const formatDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  year: "numeric",
  month: "short",
  day: "numeric",
});

function reportValue(value: number | null, unit: string) {
  return value === null ? "Unavailable" : `${formatNumber.format(value)} ${unit}`;
}

function SummaryItem({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-semibold text-foreground">{value}</dd>
      <dd className="mt-1 text-xs text-muted-foreground">{detail}</dd>
    </div>
  );
}

export function PeriodReports({ reports, unit }: { reports: Report[]; unit: WeightUnit }) {
  const [kind, setKind] = useState<Report["kind"]>("week");
  const report = reports.find((entry) => entry.kind === kind);
  if (!report) return null;

  const { nutrition, weight, training, goal } = report;
  const weightChange = weight.changeKg === null
    ? null
    : kilogramsToWeight(weight.changeKg, unit === "kg" ? "metric" : "imperial");
  const start = new Date(`${report.start}T00:00:00Z`);
  const end = new Date(`${report.end}T00:00:00Z`);
  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Report period">
        {reports.map((entry) => (
          <button
            key={entry.kind}
            type="button"
            aria-pressed={entry.kind === kind}
            onClick={() => setKind(entry.kind)}
            className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground aria-pressed:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {entry.kind === "week" ? "Last complete week" : "Last complete month"}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground" role="status">
        {formatDate.format(start)} – {formatDate.format(end)} · {report.periodDays} days in your local calendar
      </p>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryItem
          label="Average logged calories"
          value={reportValue(nutrition.calorieAverage, "kcal/day")}
          detail={`${nutrition.calorieDays} days have calorie values for every logged entry.`}
        />
        <SummaryItem
          label="Average logged protein"
          value={reportValue(nutrition.proteinAverageG, "g/day")}
          detail={`${nutrition.proteinDays} days have protein values for every logged entry.`}
        />
        <SummaryItem
          label="Nutrition logging"
          value={`${nutrition.loggedDays} of ${report.periodDays} days recorded`}
          detail={`${nutrition.estimatedDays} days include estimated values. Unlogged days have unknown intake.`}
        />
        <SummaryItem
          label="Change between weight averages"
          value={`${weightChange !== null && weightChange > 0 ? "+" : ""}${reportValue(weightChange, unit)}`}
          detail={`Compares the first and last ${weight.sampleLength} days when each has two weigh-ins on different days. ${weight.days} days recorded overall.`}
        />
        <SummaryItem
          label="Recorded workouts"
          value={training.workouts > 0 ? `${training.workouts} completed` : "None recorded"}
          detail={training.workoutsPerWeek === null
            ? "Frequency needs at least one completed workout in the log."
            : `${formatNumber.format(training.workoutsPerWeek)} per week across ${training.days} recorded training days.`}
        />
        <SummaryItem
          label="Recorded external-load volume"
          value={reportValue(
            training.externalLoadLbReps === null ? null : getVolumeInUnit(training.externalLoadLbReps, unit),
            `${unit}·reps`,
          )}
          detail="Load × reps from completed sets. Bodyweight sets add no external load."
        />
      </dl>
      <div className="grid gap-3 sm:grid-cols-2">
        <section className="rounded-xl border border-border p-3">
          <h3 className="text-sm font-semibold text-foreground">Top recorded working loads</h3>
          {training.bestLoads.length ? (
            <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
              {training.bestLoads.map((lift, index) => (
                <li key={`${lift.name}:${index}`}>
                  {lift.name} · {formatNumber.format(getLoadInUnit(lift.loadLb, unit))} {unit}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">No qualifying working loads recorded.</p>
          )}
        </section>
        <section className="rounded-xl border border-border p-3">
          <h3 className="text-sm font-semibold text-foreground">Primary muscle training</h3>
          {training.muscles.length ? (
            <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
              {training.muscles.map((entry) => (
                <li key={entry.muscle}>
                  <span className="capitalize">{entry.muscle}</span> · {entry.sets} sets across {entry.workouts} recorded workouts
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">No muscle-group sets recorded.</p>
          )}
        </section>
      </div>
      {(goal?.progressPercent != null || nutrition.loggedDays < report.periodDays || weight.changeKg === null) && (
        <div className="rounded-xl bg-cloud p-3 text-sm text-muted-foreground">
          {goal?.progressPercent != null && (
            <p>Progress toward your active weight goal reached {formatNumber.format(goal.progressPercent)}% at the last recorded weigh-in in this report.</p>
          )}
          {nutrition.loggedDays < report.periodDays && (
            <p>Record meals on more days for a fuller view of your intake patterns.</p>
          )}
          {weight.changeKg === null && (
            <p>Repeat weigh-ins on different days at the start and end of the period to compare averages.</p>
          )}
        </div>
      )}
    </div>
  );
}
