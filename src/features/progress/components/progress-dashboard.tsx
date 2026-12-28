import Link from "next/link";

import type { assessGoalTrend } from "@/domain/progress/adaptive-goals";
import type { summarizePeriodReport } from "@/domain/progress/period-report";
import {
  getLoadInUnit,
  getVolumeInUnit,
} from "@/domain/workouts/calculations";
import type { WeightUnit } from "@/domain/workouts/types";
import {
  centimetersToInches,
  kilogramsToWeight,
  roundTo,
} from "@/lib/units/conversions";
import {
  getRollingWeightTrend,
  type ProgressAnalytics,
  type ProgressRange,
} from "@/domain/progress/analytics";
import {
  ExerciseProgressionChart,
  ProgressMacroChart,
  ProgressLineChart,
  type ChartPoint,
} from "@/features/progress/components/progress-charts";
import { CheckinManager } from "@/features/progress/components/checkin-manager";
import { MuscleTrainingPanel } from "@/features/progress/components/muscle-training-panel";
import { MaintenanceEstimate } from "@/features/progress/components/maintenance-estimate";
import { PeriodReports } from "@/features/progress/components/period-reports";
import { progressCheckinHref, progressHref, progressRanges, progressSections, type ProgressView } from "@/features/progress/navigation";

function number(value: number | null, digits = 1) {
  return value === null || !Number.isFinite(value)
    ? "Unavailable"
    : value.toLocaleString("en-US", { maximumFractionDigits: digits });
}

function Panel({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="app-panel mt-5 rounded-2xl border border-border bg-card p-4 sm:p-6">
      {eyebrow && (
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {eyebrow}
        </p>
      )}
      <h2 className={`${eyebrow ? "mt-1" : ""} text-xl font-semibold text-foreground`}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function StatCard({
  title,
  value,
  detail,
}: {
  title: string;
  value: string;
  detail: string;
}) {
  return (
    <article className="app-panel rounded-2xl border border-border bg-card p-4 sm:p-5">
      <p className="text-sm font-medium text-muted-foreground">{title}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
        {value}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </article>
  );
}

function displayWeight(valueKg: number | null, unit: WeightUnit) {
  if (valueKg === null) return "Unavailable";
  const value = kilogramsToWeight(valueKg, unit === "kg" ? "metric" : "imperial");
  return `${number(value)} ${unit}`;
}

function displayVolume(valueLbReps: number, unit: WeightUnit) {
  return `${number(getVolumeInUnit(valueLbReps, unit))} ${unit}·reps`;
}

function measurementChartPoints(
  analytics: ProgressAnalytics,
  type: "weight" | "waist" | "body_fat",
  preferredUnits: "metric" | "imperial",
): ChartPoint[] {
  return analytics.body.measurements
    .filter((measurement) => measurement.measurement_type === type)
    .sort(
      (left, right) =>
        left.localDate.localeCompare(right.localDate) ||
        left.measured_at.localeCompare(right.measured_at),
    )
    .map((measurement) => ({
      date: measurement.localDate,
      value:
        type === "weight"
          ? kilogramsToWeight(measurement.value, preferredUnits)
          : type === "waist" && preferredUnits === "imperial"
            ? centimetersToInches(measurement.value)
            : measurement.value,
    }));
}

function periodComparison(
  current: number | null,
  previous: number | null,
  unit = "",
) {
  if (current === null || previous === null) {
    return "Not enough data for a previous-period comparison";
  }
  const difference = current - previous;
  const prefix = difference > 0 ? "+" : "";
  return `${prefix}${number(difference)}${unit ? ` ${unit}` : ""} vs previous period`;
}

export function ProgressDashboard({
  analytics,
  goalTrend,
  profileMaintenanceCalories,
  reports,
  comparisonAnalytics,
  range,
  view,
  preferredUnits,
  today,
}: {
  analytics: ProgressAnalytics;
  goalTrend: ReturnType<typeof assessGoalTrend>;
  profileMaintenanceCalories: number | null;
  reports: ReturnType<typeof summarizePeriodReport>[];
  comparisonAnalytics: ProgressAnalytics | null;
  range: ProgressRange;
  view: ProgressView;
  preferredUnits: "metric" | "imperial";
  today: string;
}) {
  const unit: WeightUnit = preferredUnits === "metric" ? "kg" : "lb";
  const weightUnitLabel = unit === "lb" ? "lbs" : "kg";
  const bodyWeightPoints = measurementChartPoints(
    analytics,
    "weight",
    preferredUnits,
  );
  const weightTrendPoints = getRollingWeightTrend(
    analytics.body.weightHistory,
  ).map(({ date, valueKg }) => ({
    date,
    value: valueKg === null ? null : kilogramsToWeight(valueKg, preferredUnits),
  }));
  const waistPoints = measurementChartPoints(
    analytics,
    "waist",
    preferredUnits,
  );
  const bodyFatPoints = measurementChartPoints(
    analytics,
    "body_fat",
    preferredUnits,
  );
  const nutritionPoints = analytics.nutrition.days.map((day) => ({
    date: day.date,
    value: day.hasLogs ? day.calories : null,
    target: day.targetCalories,
  }));
  const proteinPoints = analytics.nutrition.days.map((day) => ({
    date: day.date,
    value: day.hasLogs ? day.proteinG : null,
    target: day.targetProteinG,
  }));
  const workoutPoints = analytics.workouts.daily.map((day) => ({
    date: day.date,
    value: day.count > 0 ? getVolumeInUnit(day.volumeLbReps, unit) : null,
  }));
  const weeklyWorkoutPoints = analytics.workouts.weeklyCounts.map((week) => ({
    date: week.weekStart,
    value: week.count,
  }));
  const rangeStart = analytics.nutrition.days[0]?.date;
  const rangeEnd = analytics.nutrition.days.at(-1)?.date;
  const goal = analytics.goal;
  const goalProgress = goal.progressPercent;
  const progressBar =
    goalProgress === null ? 0 : Math.min(100, Math.max(0, goalProgress));
  const waist = analytics.body.latestMeasurements.waist;
  const waistUnit = preferredUnits === "metric" ? "cm" : "in";
  const waistValue =
    waist.current === null
      ? null
      : preferredUnits === "metric"
        ? waist.current
        : centimetersToInches(waist.current);
  const waistChange =
    waist.change === null
      ? null
      : preferredUnits === "metric"
        ? waist.change
        : centimetersToInches(waist.change);
  const displayedGoalRemaining =
    goal.remainingKg === null
      ? null
      : kilogramsToWeight(
          goal.remainingKg,
          preferredUnits,
        );
  const dateBreakdown = [...analytics.nutrition.days].reverse();
  const displayedTargetDays = dateBreakdown.slice(0, 30);
  const insights: string[] = [];
  if (analytics.body.weightChangeKg !== null) {
    const weightChange = kilogramsToWeight(
      analytics.body.weightChangeKg,
      preferredUnits,
    );
    insights.push(
      `Recorded body weight changed ${weightChange > 0 ? "+" : ""}${number(weightChange)} ${weightUnitLabel} between the first and latest entries in this range.`,
    );
  }
  if (comparisonAnalytics) {
    const workoutDelta =
      analytics.workouts.completed - comparisonAnalytics.workouts.completed;
    insights.push(
      workoutDelta === 0
        ? "You completed the same number of workouts as in the previous period."
        : `You completed ${Math.abs(workoutDelta)} ${workoutDelta > 0 ? "more" : "fewer"} workouts than in the previous period.`,
    );
    if (
      analytics.nutrition.averages.proteinG !== null &&
      comparisonAnalytics.nutrition.averages.proteinG !== null
    ) {
      insights.push(
        `Average protein intake was ${number(analytics.nutrition.averages.proteinG)} g/day, ${number(Math.abs(analytics.nutrition.averages.proteinG - comparisonAnalytics.nutrition.averages.proteinG))} g ${analytics.nutrition.averages.proteinG >= comparisonAnalytics.nutrition.averages.proteinG ? "higher" : "lower"} than the previous period.`,
      );
    }
  } else {
    if (analytics.body.checkInCount) {
      insights.push(
        `${analytics.body.checkInCount} recorded check-ins are available in this date range.`,
      );
    }
    if (analytics.workouts.completed) {
      insights.push(
        `${analytics.workouts.completed} completed workouts are included in this date range.`,
      );
    }
  }
  if (
    analytics.nutrition.proteinTargetPercent !== null &&
    analytics.nutrition.proteinTargetDayCount > 0
  ) {
    insights.push(
      `Protein reached at least 90% of the historical target on ${number(analytics.nutrition.proteinTargetPercent, 0)}% of logged days with a known target.`,
    );
  }

  return (
    <div className="app-page-enter mx-auto w-full max-w-6xl px-4 pb-12 pt-7 sm:px-7 sm:pt-10 lg:px-10 lg:pt-12">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Progress
        </h1>
        {view !== "body" && (
          <Link
            href={progressCheckinHref(range)}
            prefetch={false}
            className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Record a check-in
          </Link>
        )}
      </header>
      <nav aria-label="Progress sections" className="mb-5 flex flex-wrap gap-2 border-b border-border pb-3">
        {progressSections.map((option) => (
          <Link
            key={option.value}
            href={progressHref({ view: option.value, range })}
            prefetch={false}
            aria-current={view === option.value ? "page" : undefined}
            className="inline-flex min-h-11 items-center rounded-lg border border-transparent px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:border-border aria-[current=page]:bg-card aria-[current=page]:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {option.label}
          </Link>
        ))}
      </nav>
      {view !== "reports" && (
        <nav aria-label="Progress date range" className="mb-5 inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-border bg-card p-1">
          {progressRanges.map((option) => (
            <Link
              key={option.value}
              href={progressHref({ view, range: option.value })}
              prefetch={false}
              aria-current={range === option.value ? "true" : undefined}
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=true]:bg-primary aria-[current=true]:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {option.label}
            </Link>
          ))}
        </nav>
      )}

      {view === "overview" && (
      <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <StatCard
          title="Current body weight"
          value={displayWeight(analytics.body.currentWeightKg, unit)}
          detail={
            analytics.body.currentWeightKg === null
              ? "No measurement in this date range"
              : "Latest recorded weight"
          }
        />
        <StatCard
          title="Completed workouts"
          value={number(analytics.workouts.completed, 0)}
          detail={
            comparisonAnalytics
              ? periodComparison(
                  analytics.workouts.completed,
                  comparisonAnalytics.workouts.completed,
                  "workouts",
                )
              : `${number(analytics.workouts.frequencyPerWeek)} per week on average`
          }
        />
        <StatCard
          title="Average daily calories"
          value={
            analytics.nutrition.averages.calories === null
              ? "Unavailable"
              : `${number(analytics.nutrition.averages.calories, 0)} kcal`
          }
          detail={
            comparisonAnalytics
              ? periodComparison(
                  analytics.nutrition.averages.calories,
                  comparisonAnalytics.nutrition.averages.calories,
                  "kcal/day",
                )
              : `From ${analytics.nutrition.averageDays.calories} days with complete calorie data`
          }
        />
        <StatCard
          title="Average protein"
          value={
            analytics.nutrition.averages.proteinG === null
              ? "Unavailable"
              : `${number(analytics.nutrition.averages.proteinG)} g/day`
          }
          detail={
            analytics.nutrition.proteinTargetPercent === null
              ? `${analytics.nutrition.averageDays.proteinG} logged days with complete protein data`
              : `${number(analytics.nutrition.proteinTargetPercent, 0)}% of logged days reached at least 90% of protein target`
          }
        />
        <StatCard
          title="External-load volume"
          value={displayVolume(analytics.workouts.volumeLbReps, unit)}
          detail={
            comparisonAnalytics
              ? periodComparison(
                  analytics.workouts.volumeLbReps,
                  comparisonAnalytics.workouts.volumeLbReps,
                  `${weightUnitLabel}·reps`,
                )
              : "Completed externally loaded sets only"
          }
        />
      </div>

      <Panel title="Performance insights" eyebrow="At a glance">
        {insights.length ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {insights.map((insight) => (
              <li
                key={insight}
                className="rounded-xl border border-blue-100 bg-cloud p-4 text-sm text-deep-ocean"
              >
                {insight}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-xl bg-cloud p-4 text-sm text-slate-600">
            Record body check-ins, completed workouts, or meals to build
            evidence-based insights for this date range.
          </p>
        )}
      </Panel>
      </>
      )}

      {view === "reports" && (
        <Panel title="Activity reports">
          <PeriodReports reports={reports} unit={unit} />
        </Panel>
      )}
      {view === "body" && (
      <Panel title="Body measurements">
        <CheckinManager
          checkIns={analytics.body.checkIns}
          today={today}
          preferredUnits={preferredUnits}
        >
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Starting body weight"
            value={displayWeight(analytics.body.startingWeightKg, unit)}
            detail="First recorded in this date range"
          />
          <StatCard
            title="Recorded check-ins"
            value={number(analytics.body.checkInCount, 0)}
            detail="Saved check-ins in this date range"
          />
          <StatCard
            title="Target body weight"
            value={displayWeight(goal.targetWeightKg, unit)}
            detail="From your active goal"
          />
          <StatCard
            title="Weight change"
            value={
              analytics.body.weightChangeKg === null
                ? "Unavailable"
                : `${analytics.body.weightChangeKg > 0 ? "+" : ""}${number(
                    kilogramsToWeight(
                      analytics.body.weightChangeKg,
                      preferredUnits,
                    ),
                  )} ${weightUnitLabel}`
            }
            detail="From first to latest in this range"
          />
          <StatCard
            title="Waist measurement"
            value={waistValue === null ? "Unavailable" : `${number(waistValue)} ${waistUnit}`}
            detail={
              waistChange === null
                ? "No change can be calculated"
                : `Change ${waistChange > 0 ? "+" : ""}${number(waistChange)} ${waistUnit}`
            }
          />
          <StatCard
            title="Body-fat measurement"
            value={
              analytics.body.latestMeasurements.body_fat.current === null
                ? "Unavailable"
                : `${number(analytics.body.latestMeasurements.body_fat.current)}%`
            }
            detail={
              analytics.body.latestMeasurements.body_fat.change === null
                ? "Record at least two measurements to see change"
                : `Change ${
                    analytics.body.latestMeasurements.body_fat.change > 0
                      ? "+"
                      : ""
                  }${number(
                    analytics.body.latestMeasurements.body_fat.change,
                  )} percentage points`
            }
          />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <ProgressLineChart
            title="Weight history"
            description={`Each point is an actual recorded body-weight measurement in ${weightUnitLabel}. No values are interpolated.`}
            points={bodyWeightPoints}
            valueLabel={weightUnitLabel}
            emptyMessage="Record at least two body-weight measurements in this range to see a trend."
            minPoints={2}
            rangeStart={rangeStart}
            rangeEnd={rangeEnd}
          />
          <ProgressLineChart
            title="7-day weight trend"
            description={`On each weigh-in day, the average in ${weightUnitLabel} uses the latest reading from each recorded day within the past 7 days and the selected range.`}
            points={weightTrendPoints}
            valueLabel={weightUnitLabel}
            emptyMessage="Record weights on at least two different days within a 7-day period to see a rolling average."
            rangeStart={rangeStart}
            rangeEnd={rangeEnd}
          />
          <ProgressLineChart
            title="Waist history"
            description={`Recorded waist measurements in ${waistUnit}.`}
            points={waistPoints}
            color="var(--chart-accent)"
            valueLabel={waistUnit}
            emptyMessage="Record at least two waist measurements in this range to see a trend."
            minPoints={2}
            rangeStart={rangeStart}
            rangeEnd={rangeEnd}
          />
          <ProgressLineChart
            title="Body-fat history"
            description="Recorded body-fat percentages. Changes are reported in percentage points."
            points={bodyFatPoints}
            color="var(--chart-primary)"
            valueLabel="%"
            emptyMessage="Record at least two body-fat measurements in this range to see a trend."
            minPoints={2}
            rangeStart={rangeStart}
            rangeEnd={rangeEnd}
          />
        </div>
        </CheckinManager>
      </Panel>
      )}

      {view === "training" && (
      <>
      <Panel title="Training consistency">
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Completed sets"
            value={number(analytics.workouts.sets, 0)}
            detail={`${number(analytics.workouts.repetitions, 0)} total repetitions`}
          />
          <StatCard
            title="External-load volume"
            value={displayVolume(analytics.workouts.volumeLbReps, unit)}
            detail="Completed, externally loaded sets only"
          />
          <StatCard
            title="Bodyweight sets"
            value={number(analytics.workouts.bodyweightSets, 0)}
            detail="Tracked separately from load volume"
          />
          <StatCard
            title="Workout frequency"
            value={`${number(analytics.workouts.frequencyPerWeek)} / week`}
            detail={`${number(analytics.workouts.completed, 0)} workouts in range`}
          />
        </div>
        <div className="mt-5">
          <ProgressLineChart
            title="Weekly workout frequency"
            description="Number of completed workouts in each seven-day segment of the selected date range."
            points={weeklyWorkoutPoints}
            color="var(--chart-accent)"
            valueLabel="workouts"
            emptyMessage="No completed workouts in this date range."
          />
        </div>
        <div className="mt-5">
          <ProgressLineChart
            title="Daily external-load volume"
            description={`Completed set volume in ${weightUnitLabel}·reps. Days without a workout are shown as gaps.`}
            points={workoutPoints}
            valueLabel={`${weightUnitLabel}·reps`}
            emptyMessage="No completed external-load sets in this range."
          />
        </div>
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section>
            <h3 className="font-semibold text-midnight">
              Most frequently trained exercises
            </h3>
            {analytics.workouts.mostFrequentExercises.length ? (
              <ol className="mt-2 divide-y divide-blue-50 rounded-xl border border-blue-50 px-4">
                {analytics.workouts.mostFrequentExercises.map(
                  (exercise, index) => (
                    <li
                      key={exercise.key}
                      className="flex items-center justify-between gap-4 py-3 text-sm"
                    >
                      <span className="font-medium text-midnight">
                        {index + 1}. {exercise.name}
                      </span>
                      <span className="text-slate-600">
                        {exercise.sessions}{" "}
                        {exercise.sessions === 1 ? "session" : "sessions"}
                      </span>
                    </li>
                  ),
                )}
              </ol>
            ) : (
              <p className="mt-2 rounded-xl bg-cloud p-4 text-sm text-slate-600">
                Completed exercises will appear here.
              </p>
            )}
          </section>
          <StatCard
            title="Average volume per workout"
            value={
              analytics.workouts.averageVolumeLbRepsPerWorkout === null
                ? "Unavailable"
                : displayVolume(
                    analytics.workouts.averageVolumeLbRepsPerWorkout,
                    unit,
                  )
            }
            detail="Completed external-load volume divided by completed workouts"
          />
        </div>
        <div className="mt-5">
          <h3 className="font-semibold text-midnight">
            Recorded personal records
          </h3>
          {analytics.workouts.personalRecords.length ? (
            <ul className="mt-2 divide-y divide-blue-50 rounded-xl border border-blue-50 px-4">
              {analytics.workouts.personalRecords.slice(0, 8).map((record) => (
                <li
                  key={record.name}
                  className="flex items-center justify-between gap-4 py-3 text-sm"
                >
                  <span className="font-medium text-midnight">{record.name}</span>
                  <span className="font-semibold text-electric">
                    {number(getLoadInUnit(record.loadLb, unit))} {weightUnitLabel}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 rounded-xl bg-cloud p-4 text-sm text-slate-600">
              No completed externally loaded sets support a personal record in
              this range.
            </p>
          )}
        </div>
        <div className="mt-6">
          <h3 className="font-semibold text-midnight">
            Exercise progression
          </h3>
          <div className="mt-3">
            <ExerciseProgressionChart
              progression={analytics.workouts.progression.map((point) => ({
                ...point,
                bestLoadLb:
                  point.bestLoadLb === null
                    ? null
                    : getLoadInUnit(point.bestLoadLb, unit),
              }))}
              weightUnit={weightUnitLabel}
              rangeStart={rangeStart}
              rangeEnd={rangeEnd}
            />
          </div>
        </div>
      </Panel>

      <Panel title="Muscle activity" eyebrow="Recorded training">
        <MuscleTrainingPanel
          training={analytics.workouts.muscleTraining}
          secondaryTraining={analytics.workouts.secondaryMuscleTraining}
          unit={unit}
          rangeEnd={rangeEnd ?? today}
        />
      </Panel>
      </>
      )}

      {view === "nutrition" && (
      <Panel title="Nutrition trends" eyebrow="Daily intake">
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <NutrientAverage
            title="Calories"
            value={analytics.nutrition.averages.calories}
            unit="kcal"
            days={analytics.nutrition.averageDays.calories}
          />
          <NutrientAverage
            title="Protein"
            value={analytics.nutrition.averages.proteinG}
            unit="g"
            days={analytics.nutrition.averageDays.proteinG}
          />
          <NutrientAverage
            title="Carbohydrates"
            value={analytics.nutrition.averages.carbohydratesG}
            unit="g"
            days={analytics.nutrition.averageDays.carbohydratesG}
          />
          <NutrientAverage
            title="Fat"
            value={analytics.nutrition.averages.fatG}
            unit="g"
            days={analytics.nutrition.averageDays.fatG}
          />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_240px]">
          <ProgressLineChart
            title="Daily calories and target"
            description="Actual complete logged-day calories compared with the historical target effective on that date. Days without logs are shown as gaps."
            points={nutritionPoints}
            targetLabel="daily target"
            valueLabel="kcal"
            emptyMessage="No complete calorie totals from logged meals in this range."
          />
          <StatCard
            title="Target adherence"
            value={
              analytics.nutrition.adherencePercent === null
                ? "Unavailable"
                : `${number(analytics.nutrition.adherencePercent, 0)}%`
            }
            detail={`Days within 90–110% of target (${analytics.nutrition.adherenceDayCount} logged days with a known target)`}
          />
        </div>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <ProgressLineChart
            title="Daily protein and historical target"
            description="Complete logged-day protein totals compared with the target effective on each local date. Days without meals are shown as gaps."
            points={proteinPoints}
            color="var(--chart-accent)"
            targetLabel="daily target"
            valueLabel="g"
            emptyMessage="No complete protein totals from logged meals in this range."
          />
          <ProgressMacroChart days={analytics.nutrition.days} />
        </div>
        <div className="mt-5 overflow-hidden rounded-xl border border-blue-100">
          <div className="max-h-96 overflow-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-cloud text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">Date</th>
                  <th scope="col" className="px-4 py-3">Calories</th>
                  <th scope="col" className="px-4 py-3">Protein</th>
                  <th scope="col" className="px-4 py-3">Carbs</th>
                  <th scope="col" className="px-4 py-3">Fat</th>
                  <th scope="col" className="px-4 py-3">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-50">
                {displayedTargetDays.map((day) => (
                  <tr key={day.date}>
                    <th scope="row" className="whitespace-nowrap px-4 py-3 font-medium text-midnight">
                      {new Intl.DateTimeFormat("en-US", {
                        dateStyle: "medium",
                        timeZone: "UTC",
                      }).format(new Date(`${day.date}T12:00:00Z`))}
                    </th>
                    <td className="px-4 py-3 text-slate-700">
                      {!day.hasLogs
                        ? "No meals logged"
                        : day.calories === null
                          ? "Incomplete data"
                          : `${number(day.calories, 0)} kcal`}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {day.proteinG === null ? "—" : `${number(day.proteinG)} g`}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {day.carbohydratesG === null ? "—" : `${number(day.carbohydratesG)} g`}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {day.fatG === null ? "—" : `${number(day.fatG)} g`}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {day.targetCalories === null
                        ? "Unavailable"
                        : `${number(day.targetCalories, 0)} kcal`}
                    </td>
                  </tr>
                ))}
                {displayedTargetDays.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-600">
                      No nutrition days are available for this range.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {dateBreakdown.length > displayedTargetDays.length && (
            <p className="border-t border-blue-50 px-4 py-2 text-xs text-slate-500">
              Showing the most recent 30 days. Averages and chart use the full selected range.
            </p>
          )}
        </div>
      </Panel>
      )}

      {view === "goals" && (
      <>
      <Panel title="Goal progress" eyebrow="Your current goal">
        {goal.goalType === null ? (
          <p className="mt-3 rounded-xl bg-cloud p-4 text-sm text-slate-600">
            No active goal is saved. Add a goal in Profile &amp; Goals to track
            progress toward a target.
          </p>
        ) : (
          <>
            <p className="mt-2 text-sm capitalize text-slate-600">
              {goal.goalType} weight
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <StatCard
                title="Starting measurement"
                value={displayWeight(goal.startingWeightKg, unit)}
                detail="Saved when this goal was set"
              />
              <StatCard
                title="Current measurement"
                value={displayWeight(goal.currentWeightKg, unit)}
                detail="Latest measurement in this range"
              />
              <StatCard
                title="Target measurement"
                value={displayWeight(goal.targetWeightKg, unit)}
                detail="From your active goal"
              />
            </div>
            {goal.progressPercent === null ? (
              <p className="mt-4 rounded-xl bg-cloud p-4 text-sm text-slate-600">
                Progress percentage is unavailable until valid starting and
                current measurements exist.
              </p>
            ) : (
              <div className="mt-5">
                <div className="flex justify-between gap-4 text-sm">
                  <span className="font-semibold text-midnight">
                    {number(goal.progressPercent, 0)}% progress
                  </span>
                  <span className="text-slate-600">
                    {goal.status === "target_reached"
                      ? "Target reached"
                      : goal.status === "moving_away"
                        ? `Moving away · ${number(displayedGoalRemaining)} ${weightUnitLabel} remaining`
                        : `Progressing · ${number(displayedGoalRemaining)} ${weightUnitLabel} remaining`}
                  </span>
                </div>
                <div
                  className="mt-2 h-3 overflow-hidden rounded-full bg-ice"
                  role="progressbar"
                  aria-label="Goal progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={roundTo(progressBar, 0)}
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-electric to-sky"
                    style={{ width: `${progressBar}%` }}
                  />
                </div>
              </div>
            )}
          </>
        )}
      </Panel>
      <Panel title="Weight trend and goal trajectory" eyebrow="Past 28 complete days">
        <p className="mt-3 text-sm text-muted-foreground">
          Each weekly average needs weigh-ins on at least three days. The analysis uses records in the
          selected range through yesterday.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <StatCard
            title="Latest 7-day average"
            value={displayWeight(goalTrend.latestAverageKg, unit)}
            detail={`${goalTrend.weightDaysByWeek[3]} recorded days`}
          />
          <StatCard
            title="Change from previous week"
            value={displayWeight(goalTrend.lastWeekChangeKg, unit)}
            detail="Difference between consecutive weekly averages"
          />
          <StatCard
            title="Four-week trend"
            value={displayWeight(goalTrend.weeklyTrendKg, unit)}
            detail="Average weekly change across the four weekly averages"
          />
        </div>
        <div className="mt-4 space-y-2 rounded-xl bg-cloud p-4 text-sm text-muted-foreground">
          {goalTrend.possiblePlateau && (
            <p>
              Possible plateau. The four weekly averages stayed within a narrow band.
              Review recent weigh-ins, meal records, and your goal before considering changes.
            </p>
          )}
          {goalTrend.trajectory === "toward" && <p>Each weekly average moved toward your goal.</p>}
          {goalTrend.trajectory === "away" && <p>Each weekly average moved away from your goal.</p>}
          {goalTrend.trajectory === "at_target" && <p>Your most recent weekly average has reached the target.</p>}
          {goalTrend.projectedWeeks !== null && (
            <p>
              At the observed rate, reaching your target would take about {goalTrend.projectedWeeks}{" "}
              {goalTrend.projectedWeeks === 1 ? "week" : "weeks"}. Changes in your rate can shift the estimate.
            </p>
          )}
          <p>
            {goalTrend.recordedCalorieDays} of 28 days have calorie records with values for all
            logged entries. {goalTrend.hasNutritionCoverage
              ? "Each week has at least five days of calorie records."
              : "Some weeks have fewer than five days of calorie records."} These counts describe entries in the log.
          </p>
          {goalTrend.comparableCalorieDays > 0 && (
            <p>
              Logged calories were within 10% of the saved target on {goalTrend.withinTargetDays} of{" "}
              {goalTrend.comparableCalorieDays} comparable days.
            </p>
          )}
          {goalTrend.promptTargetReview && (
            <p>
              Your weight trend and logged calorie totals suggest it may be time to review your plan.{" "}
              <Link className="font-medium underline" href="/settings/profile">Review your saved targets</Link>.
            </p>
          )}
        </div>
        <MaintenanceEstimate
          key={`${range}:${today}`}
          result={goalTrend.maintenance}
          formulaCalories={profileMaintenanceCalories}
          savedTarget={analytics.nutrition.days.at(-1)?.targetCalories ?? null}
        />
      </Panel>
      </>
      )}
    </div>
  );
}

function NutrientAverage({
  title,
  value,
  unit,
  days,
}: {
  title: string;
  value: number | null;
  unit: string;
  days: number;
}) {
  return (
    <StatCard
      title={`Average ${title.toLowerCase()}`}
      value={value === null ? "Unavailable" : `${number(value, 0)} ${unit}`}
      detail={`${days} days with complete data`}
    />
  );
}
