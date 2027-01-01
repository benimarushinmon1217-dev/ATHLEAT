"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock3,
  Dumbbell,
  GripVertical,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";

import {
  calculateCompletedSetMetrics,
  getRestSecondsRemaining,
  getResumedRestEndTimestamp,
  getExerciseProgress,
  getPreviousExerciseSets,
  getLoadInUnit,
  getVolumeInUnit,
  getWorkoutDurationSeconds,
  getWorkoutExerciseKey,
  summarizeWorkouts,
} from "@/domain/workouts/calculations";
import { isValidRestDuration, pauseRestTimer } from "@/domain/workouts/rest-timer";
import {
  collectWorkingSessions,
  type WorkingSession,
} from "@/domain/workouts/progression";
import { filterWorkoutHistory } from "@/domain/workouts/history-search";
import { finishWorkoutRest, startWorkoutRest, useWorkoutRest, writeWorkoutRest } from "@/features/workouts/rest-timer-store";
import { runWorkoutActionSafely } from "@/features/workouts/workout-action-safety";
import { getWorkoutSetInputLoad, readWorkoutSetForm } from "@/features/workouts/workout-set-form";
import { ProgressionAdvice } from "./progression-advice";
import { WorkingPerformanceHistory } from "./working-performance-history";
import type {
  CustomExerciseRecord,
  ExerciseCategory,
  ExerciseEquipment,
  ExerciseLibraryRecord,
  MuscleGroup,
  WorkoutExerciseRecord,
  WorkoutSetRecord,
  WorkoutWithExercises,
  WeightUnit,
} from "@/domain/workouts/types";
import {
  categoryOptions,
  equipmentOptions,
  muscleGroups,
  setTypes,
} from "@/domain/workouts/types";
import {
  addWorkoutExercise,
  addWorkoutSet,
  createCustomExercise,
  deleteWorkout,
  deleteWorkoutSet,
  finishWorkout,
  moveWorkoutExercise,
  removeWorkoutExercise,
  renameWorkout,
  saveTrainingWeightUnit,
  saveWorkoutSet,
  startWorkout,
} from "@/features/workouts/actions";
import type { WorkoutActionResult } from "@/features/workouts/actions";
import type { WorkoutPeriod } from "@/domain/workouts/date-range";
import {
  ExerciseReorderQueue,
  getMovesForDrop,
} from "@/domain/workouts/reordering";

const equipmentLabels: Record<ExerciseEquipment, string> = {
  barbell: "Barbell",
  dumbbell: "Dumbbell",
  machine: "Machine",
  cable: "Cable",
  resistance_band: "Resistance band",
  bodyweight: "Bodyweight",
};

const categoryLabels: Record<ExerciseCategory, string> = {
  strength: "Strength",
  hypertrophy: "Hypertrophy",
  cardio: "Cardio",
  bodyweight: "Bodyweight",
  mobility: "Mobility",
};

const muscleLabels: Record<MuscleGroup, string> = {
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  forearms: "Forearms",
  quadriceps: "Quadriceps",
  hamstrings: "Hamstrings",
  glutes: "Glutes",
  calves: "Calves",
  core: "Core",
};

const controlClass =
  "min-h-11 w-full rounded-xl border border-blue-100 bg-white px-3 text-sm text-midnight outline-none focus:border-electric focus:ring-4 focus:ring-electric/10";
const actionClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-electric px-4 text-sm font-semibold text-white outline-none hover:bg-blue-600 focus-visible:ring-4 focus-visible:ring-electric/20 disabled:cursor-not-allowed disabled:opacity-50";
const subtleButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-blue-100 bg-white px-3 text-sm font-semibold text-deep-ocean outline-none hover:border-electric hover:text-electric focus-visible:ring-4 focus-visible:ring-electric/20 disabled:cursor-not-allowed disabled:opacity-45";
type WorkoutFeedbackRole = "status" | "alert";
type WorkoutFeedbackHandler = (message: string, role?: WorkoutFeedbackRole) => void;
type WorkoutFeedback = { message: string; role: WorkoutFeedbackRole };

function formatNumber(value: number, decimals = 0) {
  if (!Number.isFinite(value)) {
    throw new RangeError("Workout display values must be finite numbers.");
  }
  return Number(value.toFixed(decimals)).toLocaleString("en-US");
}

function formatDuration(seconds: number | null) {
  if (seconds === null) return "In progress";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours} hr ${minutes} min` : `${minutes} min`;
}

function formatDate(instant: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(instant));
}

export function WorkoutTracker({
  exerciseLibrary,
  customExercises,
  activeWorkout,
  history,
  progressionSessions,
  progressionHistoryIncomplete,
  period,
  weightUnit,
}: {
  exerciseLibrary: ExerciseLibraryRecord[];
  customExercises: CustomExerciseRecord[];
  activeWorkout: WorkoutWithExercises | null;
  history: WorkoutWithExercises[];
  progressionSessions: Array<[string, WorkingSession[]]>;
  progressionHistoryIncomplete: boolean;
  period: WorkoutPeriod;
  weightUnit: WeightUnit;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [unitSaving, startUnitTransition] = useTransition();
  const [feedback, setFeedback] = useState<WorkoutFeedback | null>(null);
  const [selectedWeightUnit, setSelectedWeightUnit] = useState(weightUnit);
  const [name, setName] = useState("Training session");
  const [search, setSearch] = useState("");
  const [muscleFilter, setMuscleFilter] = useState("all");
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [libraryExpanded, setLibraryExpanded] = useState(false);

  const visibleExercises = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    const catalog = exerciseLibrary.map((exercise) => ({
      id: exercise.id,
      source: "library" as const,
      name: exercise.name,
      description: exercise.description,
      instructions: exercise.instructions,
      primaryMuscle: exercise.primary_muscle,
      secondaryMuscles: exercise.secondary_muscles,
      equipment: exercise.equipment,
      category: exercise.category,
    }));
    const custom = customExercises.map((exercise) => ({
      id: exercise.id,
      source: "custom" as const,
      name: exercise.name,
      description: exercise.description,
      instructions: exercise.instructions,
      primaryMuscle: exercise.primary_muscle,
      secondaryMuscles: exercise.secondary_muscles,
      equipment: exercise.equipment,
      category: exercise.category,
    }));
    return [...catalog, ...custom].filter((exercise) => {
      const matchesSearch = !term || exercise.name.toLocaleLowerCase().includes(term);
      const matchesMuscle =
        muscleFilter === "all" || exercise.primaryMuscle === muscleFilter;
      return matchesSearch && matchesMuscle;
    });
  }, [customExercises, exerciseLibrary, muscleFilter, search]);

  const summary = summarizeWorkouts(history);
  const progress = getExerciseProgress(history);
  const [historySearch, setHistorySearch] = useState("");
  const matchingHistory = filterWorkoutHistory(history, historySearch);
  const workingSessions = useMemo(() => collectWorkingSessions(history), [history]);
  const progressionByExercise = useMemo(
    () => new Map(progressionSessions),
    [progressionSessions],
  );
  const groupedProgress = new Map<string, typeof progress>();
  for (const point of progress) {
    const rows = groupedProgress.get(point.key) ?? [];
    rows.push(point);
    groupedProgress.set(point.key, rows);
  }
  const progressByExercise = [...groupedProgress.values()];

  function reportFeedback(message: string, role: WorkoutFeedbackRole = "status") {
    setFeedback(message ? { message, role } : null);
  }

  function runAction<T>(
    action: (input: unknown) => Promise<WorkoutActionResult<T>>,
    input: unknown,
    successMessage: string,
  ) {
    reportFeedback("");
    startTransition(async () => {
      const result = await runWorkoutActionSafely(() => action(input));
      if (!result.ok) {
        reportFeedback(result.error, "alert");
        return;
      }
      reportFeedback(successMessage);
      router.refresh();
    });
  }

  function handleStart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runAction(startWorkout, { name }, "Workout started.");
  }

  function changeWeightUnit(nextUnit: WeightUnit) {
    if (nextUnit === selectedWeightUnit) return;
    reportFeedback("");
    startUnitTransition(async () => {
      const result = await runWorkoutActionSafely(() =>
        saveTrainingWeightUnit(nextUnit === "kg" ? "metric" : "imperial"),
      );
      if (!result.ok) {
        reportFeedback(result.error, "alert");
        return;
      }
      setSelectedWeightUnit(result.data?.weightUnit ?? nextUnit);
      reportFeedback("Training units saved.");
      router.refresh();
    });
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-12 pt-7 sm:px-7 sm:pt-10 lg:px-10 lg:pt-12">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4 sm:mb-9">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight text-midnight sm:text-4xl">
              Workouts
            </h1>
            <div
              aria-label="Training weight unit"
              role="group"
              className="inline-flex rounded-xl border border-blue-100 bg-white p-1 shadow-sm"
            >
              {([
                { label: "KG", unit: "kg" },
                { label: "LBS", unit: "lb" },
              ] as const).map(({ label, unit }) => (
                <button
                  key={unit}
                  type="button"
                  aria-pressed={selectedWeightUnit === unit}
                  disabled={unitSaving}
                  onClick={() => changeWeightUnit(unit)}
                  className={`min-h-9 min-w-14 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric disabled:opacity-60 ${
                    selectedWeightUnit === unit
                      ? "bg-midnight text-white"
                      : "text-deep-ocean hover:bg-cloud"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {unitSaving && (
              <span role="status" className="text-xs text-slate-600">
                Saving…
              </span>
            )}
          </div>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Start a workout, add exercises, and record each set.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="#training-schedule" className={subtleButtonClass}>
            Schedule
          </a>
          <a href="#routine-title" className={subtleButtonClass}>
            Routines
          </a>
        </div>
      </header>

      {feedback && (
        <p
          role={feedback.role}
          className="mb-5 rounded-xl border border-blue-100 bg-ice/50 px-4 py-3 text-sm text-deep-ocean"
        >
          {feedback.message}
        </p>
      )}

      {activeWorkout ? (
        <ActiveWorkout
          key={activeWorkout.id}
          workout={activeWorkout}
          history={history}
          visibleExercises={visibleExercises}
          search={search}
          onSearch={setSearch}
          muscleFilter={muscleFilter}
          onMuscleFilter={setMuscleFilter}
          showCustomForm={showCustomForm}
          onToggleCustomForm={() => setShowCustomForm((shown) => !shown)}
          libraryExpanded={libraryExpanded}
          libraryCount={visibleExercises.length}
          onToggleLibrary={() => setLibraryExpanded((expanded) => !expanded)}
          weightUnit={selectedWeightUnit}
          pending={pending}
          runAction={runAction}
          onFeedback={reportFeedback}
        />
      ) : (
        <section className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-ice text-electric">
              <Dumbbell aria-hidden="true" size={22} />
            </span>
            <div className="flex-1">
              <h2 className="text-xl font-semibold text-midnight">
                Start a workout
              </h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Add exercises after starting, then log each set as you go.
              </p>
              <form
                onSubmit={handleStart}
                className="mt-4 flex flex-col gap-3 sm:flex-row"
              >
                <label className="sr-only" htmlFor="start-workout-name">
                  Workout name
                </label>
                <input
                  id="start-workout-name"
                  className={controlClass}
                  value={name}
                  maxLength={120}
                  onChange={(event) => setName(event.target.value)}
                  required
                />
                <button className={`${actionClass} shrink-0`} disabled={pending}>
                  <Dumbbell aria-hidden="true" size={17} />
                  {pending ? "Starting…" : "Start workout"}
                </button>
              </form>
            </div>
          </div>
        </section>
      )}

      <details className="app-panel mt-6 rounded-xl border border-border bg-card px-4 text-card-foreground">
        <summary className="min-h-12 cursor-pointer py-3 font-semibold">
          Progress and workout history
        </summary>
        <div className="pb-4">
      <section aria-labelledby="workout-stats-heading" className="mt-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-slate-600">
              Completed sessions
            </p>
            <h2
              id="workout-stats-heading"
              className="mt-1 text-xl font-semibold text-midnight"
            >
              Training summary
            </h2>
          </div>
          <div
            aria-label="Workout history date range"
            className="inline-flex rounded-xl border border-blue-100 bg-white p-1"
          >
            {(["week", "month"] as const).map((range) => (
              <Link
                key={range}
                href={`/workouts?period=${range}`}
                aria-current={period === range ? "page" : undefined}
                className={`inline-flex min-h-9 items-center rounded-lg px-3 text-sm font-medium capitalize ${
                  period === range
                    ? "bg-midnight text-white"
                    : "text-deep-ocean hover:bg-cloud"
                }`}
              >
                {range}
              </Link>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard label="Workouts" value={summary.workoutsCompleted} />
          <MetricCard
            label="Completed sets"
            value={summary.completedSets}
          />
          <MetricCard label="Repetitions" value={summary.repetitions} />
          <MetricCard
            label="External-load volume"
            value={`${formatNumber(getVolumeInUnit(summary.externalLoadVolumeLb, selectedWeightUnit), 1)} ${selectedWeightUnit === "lb" ? "lbs" : "kg"}·reps`}
          />
        </div>
        {summary.bodyweightSets > 0 && (
          <p className="mt-3 text-xs text-slate-600">
            Plus {summary.bodyweightSets} completed bodyweight set
            {summary.bodyweightSets === 1 ? "" : "s"} without external load.
          </p>
        )}
      </section>

      <section aria-labelledby="exercise-progress-heading" className="mt-9">
        <div className="mb-4">
          <p className="text-sm font-medium text-slate-600">
            From recorded sets in the selected range
          </p>
          <h2
            id="exercise-progress-heading"
            className="mt-1 text-xl font-semibold text-midnight"
          >
            Exercise progression
          </h2>
        </div>
        {progressByExercise.length === 0 ? (
          <EmptyCard>
            Finish a workout with at least one completed set to see your
            exercise history and personal bests here.
          </EmptyCard>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {progressByExercise.map((rows) => {
              const latest = rows[rows.length - 1];
              const exerciseWorkingSessions = workingSessions.get(latest.key) ?? [];
              const bestLoad = rows.reduce<number | null>(
                (best, row) =>
                  row.bestLoadLb === null
                    ? best
                    : best === null
                      ? row.bestLoadLb
                      : Math.max(best, row.bestLoadLb),
                null,
              );
              return (
                <article
                  key={latest.key}
                  className="app-panel min-w-0 rounded-2xl border border-blue-100 bg-white p-5"
                >
                  <h3 className="font-semibold text-midnight">{latest.name}</h3>
                  <p className="mt-1 text-xs text-slate-600">
                    {rows.length} recorded session{rows.length === 1 ? "" : "s"}
                    {" · "}latest {formatDate(latest.date, latest.timezone)}
                  </p>
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <ProgressDetail
                      label={`Best ${period} load (${selectedWeightUnit === "lb" ? "lbs" : "kg"})`}
                      value={
                        bestLoad === null
                          ? "No external load recorded"
                          : `${formatNumber(
                              getLoadInUnit(bestLoad, selectedWeightUnit),
                              1,
                            )} ${selectedWeightUnit === "lb" ? "lbs" : "kg"}`
                      }
                    />
                    <ProgressDetail
                      label="Latest external volume"
                      value={`${formatNumber(getVolumeInUnit(latest.externalLoadVolumeLb, selectedWeightUnit), 1)} ${selectedWeightUnit === "lb" ? "lbs" : "kg"}·reps`}
                    />
                    <ProgressDetail
                      label="Latest repetitions"
                      value={formatNumber(latest.repetitions)}
                    />
                    <ProgressDetail
                      label="Bodyweight sets"
                      value={formatNumber(latest.bodyweightSets)}
                    />
                  </dl>
                  <WorkingPerformanceHistory sessions={exerciseWorkingSessions} unit={selectedWeightUnit} />
                  <ProgressionAdvice
                    sessions={progressionByExercise.get(latest.key) ?? []}
                    historyIncomplete={progressionHistoryIncomplete}
                  />
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="workout-history-heading" className="mt-9">
        <div className="mb-4">
          <p className="text-sm font-medium text-slate-600">
            {period === "week" ? "This local week" : "This local month"}
          </p>
          <h2
            id="workout-history-heading"
            className="mt-1 text-xl font-semibold text-midnight"
          >
            Workout history
          </h2>
        </div>
        {history.length === 0 ? (
          <EmptyCard>
            No completed workouts in this date range yet. Your history will
            appear here after you finish a session.
          </EmptyCard>
        ) : (
          <>
            <label className="mb-3 grid max-w-lg gap-1 text-sm text-muted-foreground">
              Search by workout or exercise
              <input
                type="search"
                className="min-h-11 rounded-lg border border-input bg-card px-3 text-foreground"
                value={historySearch}
                onChange={(event) => setHistorySearch(event.target.value)}
              />
            </label>
            {matchingHistory.length === 0 ? (
              <p role="status" className="py-3 text-sm text-muted-foreground">No workouts in this period match your search.</p>
            ) : (
              <div className="space-y-3">
                {matchingHistory.map((workout) => (
                  <WorkoutHistoryCard
                    key={workout.id}
                    workout={workout}
                    weightUnit={selectedWeightUnit}
                    pending={pending}
                    runAction={runAction}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>
        </div>
      </details>
    </div>
  );
}

function ActiveWorkout({
  workout,
  history,
  visibleExercises,
  search,
  onSearch,
  muscleFilter,
  onMuscleFilter,
  showCustomForm,
  onToggleCustomForm,
  libraryExpanded,
  libraryCount,
  onToggleLibrary,
  weightUnit,
  pending,
  runAction,
  onFeedback,
}: {
  workout: WorkoutWithExercises;
  history: WorkoutWithExercises[];
  visibleExercises: {
    id: string;
    source: "library" | "custom";
    name: string;
    description: string;
    instructions: string[];
    primaryMuscle: MuscleGroup;
    secondaryMuscles: MuscleGroup[];
    equipment: ExerciseEquipment;
    category: ExerciseCategory;
  }[];
  search: string;
  onSearch: (value: string) => void;
  muscleFilter: string;
  onMuscleFilter: (value: string) => void;
  showCustomForm: boolean;
  onToggleCustomForm: () => void;
  libraryExpanded: boolean;
  libraryCount: number;
  onToggleLibrary: () => void;
  weightUnit: WeightUnit;
  pending: boolean;
  runAction: <T>(
    action: (input: unknown) => Promise<WorkoutActionResult<T>>,
    input: unknown,
    successMessage: string,
  ) => void;
  onFeedback: WorkoutFeedbackHandler;
}) {
  const router = useRouter();
  const exercises = workout.exercises;
  const [pendingSetMutations, setPendingSetMutations] = useState(0);
  const previousSetsByExercise = useMemo(
    () => getPreviousExerciseSets(history, workout.started_at),
    [history, workout.started_at],
  );
  const initialOrder = exercises.map((exercise) => exercise.id);
  const defaultRestSeconds = useRef(90);
  const [orderedExerciseIds, setOrderedExerciseIds] = useState(initialOrder);
  const [reordering, setReordering] = useState(false);
  const workoutMutationPending = pending || reordering || pendingSetMutations > 0;
  const draggedExerciseId = useRef<string | null>(null);
  const [draggingExercise, setDraggingExercise] = useState(false);
  const [dropTargetExerciseId, setDropTargetExerciseId] = useState<string | null>(
    null,
  );
  const [reorderQueue] = useState(
    () =>
      new ExerciseReorderQueue(
        initialOrder,
        (move) =>
          moveWorkoutExercise({
            workoutId: workout.id,
            workoutExerciseId: move.exerciseId,
            direction: move.direction,
          }),
        setOrderedExerciseIds,
        setReordering,
        (message) => onFeedback(message, "alert"),
        (success) => {
          if (success) onFeedback("Exercise order updated.");
          router.refresh();
        },
      ),
  );
  useEffect(() => {
    reorderQueue.sync(exercises.map((exercise) => exercise.id));
  }, [exercises, reorderQueue]);
  const orderedExercises = useMemo(() => {
    const exercisesById = new Map(
      exercises.map((exercise) => [exercise.id, exercise]),
    );
    const ordered = orderedExerciseIds
      .map((id) => exercisesById.get(id))
      .filter(
        (exercise): exercise is (typeof exercises)[number] =>
          exercise !== undefined,
      );
    const included = new Set(ordered.map((exercise) => exercise.id));
    return [
      ...ordered,
      ...exercises.filter((exercise) => !included.has(exercise.id)),
    ];
  }, [orderedExerciseIds, exercises]);
  const setMetrics = workout.exercises.reduce(
    (total, exercise) => {
      const metrics = calculateCompletedSetMetrics(exercise.sets);
      total.completed += metrics.completedSets;
      total.bodyweight += metrics.bodyweightSets;
      return total;
    },
    { completed: 0, bodyweight: 0 },
  );

  function moveExercise(exerciseId: string, direction: -1 | 1) {
    reorderQueue.enqueue([{ exerciseId, direction }]);
  }

  function dropExercise(targetId: string) {
    const draggedId = draggedExerciseId.current;
    draggedExerciseId.current = null;
    if (!draggedId || draggedId === targetId) return;
    reorderQueue.enqueue(
      getMovesForDrop(reorderQueue.order, draggedId, targetId),
    );
  }

  function closeSession(action: () => Promise<WorkoutActionResult>, message: string) {
    runAction(async () => {
      const result = await action();
      if (result.ok) writeWorkoutRest(workout.id, null);
      return result;
    }, undefined, message);
  }

  return (
    <section
      aria-labelledby="active-workout-heading"
      className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-ice px-2.5 py-1 text-xs font-semibold text-deep-ocean">
            <span className="size-1.5 rounded-full bg-electric" />
            In progress
          </p>
          <h2
            id="active-workout-heading"
            className="mt-3 text-2xl font-semibold text-midnight"
          >
            {workout.name}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Started {formatDate(workout.started_at, workout.timezone)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={subtleButtonClass}
            disabled={workoutMutationPending}
            onClick={() => {
              if (window.confirm("Discard this unfinished workout and its sets?")) {
                closeSession(
                  () => deleteWorkout({ workoutId: workout.id, expectedStatus: "in_progress" }),
                  "Workout discarded.",
                );
              }
            }}
          >
            <Trash2 aria-hidden="true" size={16} />
            Discard
          </button>
          <button
            type="button"
            className={actionClass}
            disabled={workoutMutationPending}
            onClick={() => {
              if (window.confirm("Finish and save this workout?")) {
                closeSession(() => finishWorkout({ workoutId: workout.id }), "Workout completed and saved.");
              }
            }}
          >
            <Check aria-hidden="true" size={17} />
            Finish workout
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
        <span>{setMetrics.completed} completed sets</span>
        <span>{setMetrics.bodyweight} bodyweight sets</span>
        <span>{workout.exercises.length} exercises</span>
      </div>

      <div className="mt-5">
        <RestTimer workoutId={workout.id} onDurationChange={(seconds) => { defaultRestSeconds.current = seconds; }} />
      </div>

      <details
        open={libraryExpanded}
        className="mt-6 border-t border-blue-50 pt-5"
      >
        <summary
          className="min-h-11 cursor-pointer list-none rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-electric/20 [&::-webkit-details-marker]:hidden"
          onClick={(event) => {
            event.preventDefault();
            onToggleLibrary();
          }}
        >
          <span className="flex flex-wrap items-center justify-between gap-3">
            <span>
              <span className="block text-lg font-semibold text-midnight">
                Exercise library
              </span>
              <span className="mt-1 block text-sm text-slate-600">
                {libraryCount} available · Search, filter, and add.
              </span>
            </span>
            <span className={subtleButtonClass}>
              {!libraryExpanded && <Search aria-hidden="true" size={16} />}
              {libraryExpanded ? "Hide library" : "Browse exercises"}
            </span>
          </span>
        </summary>
        <div className="mt-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <p className="text-sm text-slate-600">
              Starter and custom exercises
            </p>
            <button
              type="button"
              className={subtleButtonClass}
              disabled={workoutMutationPending}
              onClick={onToggleCustomForm}
            >
              <Plus aria-hidden="true" size={16} />
              {showCustomForm ? "Close custom exercise" : "Create custom exercise"}
            </button>
          </div>
          {showCustomForm && (
            <CustomExerciseForm
              pending={workoutMutationPending}
              onFeedback={onFeedback}
              onRefresh={() => router.refresh()}
            />
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_220px]">
            <label className="relative block">
              <span className="sr-only">Search exercises</span>
              <Search
                aria-hidden="true"
                size={17}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                className={`${controlClass} pl-10`}
                type="search"
                placeholder="Search by exercise name"
                value={search}
                onChange={(event) => onSearch(event.target.value)}
              />
            </label>
            <label>
              <span className="sr-only">Filter by primary muscle group</span>
              <select
                className={controlClass}
                value={muscleFilter}
                onChange={(event) => onMuscleFilter(event.target.value)}
              >
                <option value="all">All muscle groups</option>
                {muscleGroups.map((muscle) => (
                  <option key={muscle} value={muscle}>
                    {muscleLabels[muscle]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {visibleExercises.map((exercise) => (
              <li
                key={`${exercise.source}-${exercise.id}`}
                className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-blue-50 bg-white p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-midnight">
                    {exercise.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {muscleLabels[exercise.primaryMuscle]}
                    {" · "}
                    {equipmentLabels[exercise.equipment]}
                    {" · "}
                    {categoryLabels[exercise.category]}
                    {exercise.source === "custom" ? " · Custom" : ""}
                  </p>
                  {exercise.secondaryMuscles.length > 0 && (
                    <p className="mt-1 text-xs text-slate-500">
                      Also:{" "}
                      {exercise.secondaryMuscles
                        .map((muscle) => muscleLabels[muscle])
                        .join(", ")}
                    </p>
                  )}
                  {exercise.description && (
                    <p className="mt-1 text-xs leading-5 text-slate-600">
                      {exercise.description}
                    </p>
                  )}
                  {exercise.instructions.length > 0 && (
                    <details className="mt-1 text-xs text-deep-ocean">
                      <summary className="min-h-8 cursor-pointer py-1 font-medium">
                        Instructions
                      </summary>
                      <ol className="list-inside list-decimal space-y-1 pb-1 text-slate-600">
                        {exercise.instructions.map((instruction, index) => (
                          <li key={`${exercise.id}-instruction-${index}`}>
                            {instruction}
                          </li>
                        ))}
                      </ol>
                    </details>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={`Add ${exercise.name} to workout`}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-ice px-3 text-sm font-semibold text-deep-ocean hover:bg-electric hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={workoutMutationPending}
                  onClick={() =>
                    runAction(
                      addWorkoutExercise,
                      {
                        workoutId: workout.id,
                        exerciseId: exercise.id,
                        source: exercise.source,
                      },
                      `${exercise.name} added.`,
                    )
                  }
                >
                  <Plus aria-hidden="true" size={15} />
                  Add
                </button>
              </li>
            ))}
          </ul>
          {visibleExercises.length === 0 && (
            <p className="mt-4 text-sm text-slate-600">
              No exercises match those filters.
            </p>
          )}
        </div>
      </details>

      <div className="mt-6 border-t border-blue-50 pt-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-midnight">
              Exercises in this session
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Reorder with the drag handle or the Move Up/Down buttons.
            </p>
          </div>
          {reordering && (
            <p role="status" className="text-sm text-deep-ocean">
              Saving exercise order…
            </p>
          )}
        </div>
        {orderedExercises.length === 0 ? (
          <EmptyCard>
            No exercises added yet. Browse the exercise library above to choose
            your first exercise.
          </EmptyCard>
        ) : (
          <div className="space-y-3">
            {orderedExercises.map((exercise, index) => (
              <article
                key={exercise.id}
                onDragOver={(event) => {
                  if (draggedExerciseId.current) event.preventDefault();
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  dropExercise(exercise.id);
                  setDropTargetExerciseId(null);
                }}
                onDragEnter={() => {
                  if (draggedExerciseId.current) {
                    setDropTargetExerciseId(exercise.id);
                  }
                }}
                className={`rounded-2xl border p-4 transition-colors sm:p-5 ${
                  dropTargetExerciseId === exercise.id && draggingExercise
                    ? "border-electric bg-ice/80"
                    : draggingExercise
                      ? "border-blue-200 bg-cloud"
                      : "border-blue-100 bg-cloud/70"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2">
                    <button
                      type="button"
                      draggable={!workoutMutationPending}
                      aria-label={`Drag ${exercise.exercise_name_snapshot} to reorder`}
                      title="Drag to reorder"
                      className="hidden size-10 shrink-0 cursor-grab items-center justify-center rounded-lg border border-blue-100 bg-white text-slate-500 active:cursor-grabbing sm:inline-flex"
                      onDragStart={(event) => {
                        draggedExerciseId.current = exercise.id;
                        setDraggingExercise(true);
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", exercise.id);
                      }}
                      onDragEnd={() => {
                        draggedExerciseId.current = null;
                        setDraggingExercise(false);
                        setDropTargetExerciseId(null);
                      }}
                    >
                      <GripVertical aria-hidden="true" size={18} />
                    </button>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-600">
                        {muscleLabels[exercise.primary_muscle_snapshot]}
                      </p>
                      <h4 className="mt-1 font-semibold text-midnight">
                        {exercise.exercise_name_snapshot}
                      </h4>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      aria-label={`Move ${exercise.exercise_name_snapshot} up`}
                      title="Move up"
                      className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border border-blue-100 bg-white px-2 text-sm font-medium text-deep-ocean hover:text-electric disabled:cursor-not-allowed disabled:opacity-40"
                      disabled={workoutMutationPending || index === 0}
                      onClick={() => moveExercise(exercise.id, -1)}
                    >
                      <ArrowUp aria-hidden="true" size={16} />
                      <span className="hidden sm:inline">Move up</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${exercise.exercise_name_snapshot} down`}
                      title="Move down"
                      className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border border-blue-100 bg-white px-2 text-sm font-medium text-deep-ocean hover:text-electric disabled:cursor-not-allowed disabled:opacity-40"
                      disabled={
                        workoutMutationPending || index === orderedExercises.length - 1
                      }
                      onClick={() => moveExercise(exercise.id, 1)}
                    >
                      <ArrowDown aria-hidden="true" size={16} />
                      <span className="hidden sm:inline">Move down</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${exercise.exercise_name_snapshot}`}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-blue-100 bg-white text-slate-600 hover:border-red-200 hover:text-red-700 disabled:opacity-50"
                      disabled={workoutMutationPending}
                      onClick={() => {
                        if (window.confirm("Remove this exercise and its sets?")) {
                          runAction(
                            removeWorkoutExercise,
                            {
                              workoutId: workout.id,
                              workoutExerciseId: exercise.id,
                            },
                            "Exercise removed.",
                          );
                        }
                      }}
                    >
                      <Trash2 aria-hidden="true" size={16} />
                    </button>
                  </div>
                </div>
                <PreviousExerciseSets
                  exercise={exercise}
                  previousSetsByExercise={previousSetsByExercise}
                  weightUnit={weightUnit}
                />
                {exercise.planned_rest_seconds && (
                  <p className="mt-2 text-sm text-muted-foreground">Planned rest: {exercise.planned_rest_seconds}s</p>
                )}
                {exercise.sets.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    {exercise.sets.map((set) => (
                      <SetEditor
                        key={`${set.id}:${set.updated_at}:${weightUnit}`}
                        set={set}
                        weightUnit={weightUnit}
                        pending={workoutMutationPending}
                        onFeedback={onFeedback}
                        onRefresh={() => router.refresh()}
                        onNewlyCompleted={() => {
                          startWorkoutRest(workout.id, exercise.planned_rest_seconds ?? defaultRestSeconds.current, Date.now());
                        }}
                        onMutationPendingChange={(isMutationPending) => {
                          setPendingSetMutations((current) =>
                            Math.max(0, current + (isMutationPending ? 1 : -1)),
                          );
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-slate-600">
                    No sets yet. Add one when you are ready.
                  </p>
                )}
                <button
                  type="button"
                  className={`${subtleButtonClass} mt-3`}
                  disabled={workoutMutationPending}
                  onClick={() =>
                    runAction(
                      addWorkoutSet,
                      { workoutExerciseId: exercise.id },
                      "Set added.",
                    )
                  }
                >
                  <Plus aria-hidden="true" size={16} />
                  Add set
                </button>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function PreviousExerciseSets({
  exercise,
  previousSetsByExercise,
  weightUnit,
}: {
  exercise: WorkoutExerciseRecord;
  previousSetsByExercise: ReturnType<typeof getPreviousExerciseSets>;
  weightUnit: WeightUnit;
}) {
  const key = getWorkoutExerciseKey(exercise);
  const previous = key ? previousSetsByExercise.get(key) : undefined;
  if (!previous) return null;

  return (
    <details className="mt-3 rounded-xl border border-border bg-card px-3 text-sm text-card-foreground">
      <summary className="min-h-11 cursor-pointer py-3 font-medium">
        Previous sets in this history range · {formatDate(previous.date, previous.timezone)}
      </summary>
      <ul className="space-y-1 pb-3">
        {previous.sets.map((set) => (
          <li key={set.id}>
            {set.repetitions} {set.repetitions === 1 ? "rep" : "reps"} ·{" "}
            {set.load_lb === null
              ? "Bodyweight"
              : `${formatNumber(getLoadInUnit(set.load_lb, weightUnit), 2)} ${weightUnit}`}{" "}
            · {set.set_type.replaceAll("_", " ")}
          </li>
        ))}
      </ul>
    </details>
  );
}

function SetEditor({
  set,
  weightUnit,
  pending,
  onFeedback,
  onRefresh,
  onNewlyCompleted,
  onMutationPendingChange,
  readOnly = false,
}: {
  set: WorkoutSetRecord;
  weightUnit: WeightUnit;
  pending: boolean;
  onFeedback: WorkoutFeedbackHandler;
  onRefresh: () => void;
  onNewlyCompleted?: () => void;
  onMutationPendingChange?: (pending: boolean) => void;
  readOnly?: boolean;
}) {
  const [completed, setCompleted] = useState(set.completed);
  const [localFeedback, setLocalFeedback] = useState("");
  const [isPending, startTransition] = useTransition();
  const inFlight = useRef(false);
  const active = onNewlyCompleted !== undefined;
  const unitLoad = getWorkoutSetInputLoad(set.load_lb, weightUnit);

  function report(message: string) {
    setLocalFeedback(message);
    onFeedback("");
  }

  function mutate(operation: () => Promise<void>) {
    if (pending || inFlight.current) return;
    inFlight.current = true;
    onMutationPendingChange?.(true);
    startTransition(async () => {
      try {
        await operation();
      } catch {
        report("The request could not be confirmed. Check your connection and try again.");
      } finally {
        inFlight.current = false;
        onMutationPendingChange?.(false);
      }
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const toggled = submitter instanceof HTMLButtonElement && submitter.value === "toggle-completion";
    const nextCompleted = toggled ? !completed : completed;
    const input = readWorkoutSetForm(new FormData(event.currentTarget), set, weightUnit, nextCompleted);
    mutate(async () => {
      const result = await saveWorkoutSet(input);
      if (!result.ok) {
        report(result.error);
        return;
      }
      setLocalFeedback("");
      setCompleted(nextCompleted);
      onFeedback(toggled ? (nextCompleted ? "Set completed." : "Set reopened.") : "Set saved.");
      if (result.data?.newlyCompleted) onNewlyCompleted?.();
      onRefresh();
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`grid grid-cols-2 gap-2 rounded-xl border p-3 sm:grid-cols-[minmax(4rem,auto)_1fr_1fr_1fr] sm:items-end ${
        completed ? "border-primary/30 bg-muted" : "border-border bg-card"
      }`}
    >
      <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
        <span className="text-xs font-semibold text-muted-foreground">Set</span>
        <span className="font-semibold text-foreground">{set.set_number}</span>
        {completed && <Check aria-label="Completed" size={16} className="text-primary" />}
      </div>
      <label className="text-xs font-medium text-slate-600">
        Repetitions
        <input
          className={`${controlClass} mt-1`}
          name="repetitions"
          disabled={pending || isPending || readOnly}
          type="number"
          min={1}
          max={1000}
          step={1}
          inputMode="numeric"
          defaultValue={set.repetitions}
          required
        />
      </label>
      <label className="text-xs font-medium text-slate-600">
        External load ({weightUnit === "lb" ? "lbs" : "kg"})
        <input
          className={`${controlClass} mt-1`}
          name="load"
          disabled={pending || isPending || readOnly}
          type="number"
          min={0}
          max={weightUnit === "kg" ? 10000 : 22046.226}
          step="any"
          inputMode="decimal"
          placeholder="Bodyweight / none"
          defaultValue={unitLoad}
        />
      </label>
      <label className="col-span-2 text-xs font-medium text-slate-600 sm:col-span-1">
        Set type
        <select
          className={`${controlClass} mt-1`}
          name="setType"
          disabled={pending || isPending || readOnly}
          defaultValue={set.set_type}
        >
          {setTypes.map((type) => (
            <option key={type} value={type}>
              {type.replace("_", " ")}
            </option>
          ))}
        </select>
      </label>
      <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-4">
        {readOnly ? (
          <span className="inline-flex min-h-11 items-center px-1 text-xs font-semibold text-foreground">
            {completed ? "Completed" : "Not completed"}
          </span>
        ) : !active && <label className="inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-xs font-semibold text-foreground">
          <input
            type="checkbox"
            disabled={pending || isPending}
            checked={completed}
            onChange={(event) => setCompleted(event.target.checked)}
            className="size-4 accent-electric"
          />
          Completed
        </label>}
        {!readOnly && <button
          type="submit"
          className={active ? subtleButtonClass : actionClass}
          disabled={pending || isPending}
        >
          {isPending ? "Saving…" : "Save set"}
        </button>}
        {active && (
          <button
            type="submit"
            value="toggle-completion"
            className={completed ? subtleButtonClass : `${actionClass} grow sm:grow-0`}
            disabled={pending || isPending}
            aria-label={completed ? `Mark set ${set.set_number} incomplete` : `Complete set ${set.set_number}`}
          >
            {completed ? "Mark incomplete" : "Complete set"}
          </button>
        )}
        {active && (
          <button type="button" className={subtleButtonClass} disabled={pending || isPending} onClick={() => {
            mutate(async () => {
              const result = await addWorkoutSet({ workoutExerciseId: set.workout_exercise_id, copySetId: set.id });
              if (!result.ok) {
                report(result.error);
                return;
              }
              setLocalFeedback("");
              onFeedback("Set duplicated.");
              onRefresh();
            });
          }}>
            Duplicate
          </button>
        )}
        {!readOnly && <button
          type="button"
          aria-label={`Delete set ${set.set_number}`}
          className="inline-flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          disabled={pending || isPending}
          onClick={() => {
            if (!window.confirm(`Delete set ${set.set_number}?`)) return;
            mutate(async () => {
              const result = await deleteWorkoutSet({ id: set.id, updatedAt: set.updated_at });
              if (!result.ok) {
                report(result.error);
                return;
              }
              setLocalFeedback("");
              onFeedback("Set deleted.");
              onRefresh();
            });
          }}
        >
          <Trash2 aria-hidden="true" size={16} />
        </button>}
      </div>
      <label className="col-span-2 text-xs font-medium text-slate-600 sm:col-span-4">
        Notes (optional)
        <input
          className={`${controlClass} mt-1`}
          name="notes"
          disabled={pending || isPending || readOnly}
          maxLength={500}
          defaultValue={set.notes}
          placeholder="Add a note"
        />
      </label>
      {localFeedback && (
        <p role="alert" className="col-span-2 text-xs font-medium text-destructive sm:col-span-4">
          {localFeedback}
        </p>
      )}
    </form>
  );
}

function CustomExerciseForm({
  pending,
  onFeedback,
  onRefresh,
}: {
  pending: boolean;
  onFeedback: WorkoutFeedbackHandler;
  onRefresh: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [customInstructions, setCustomInstructions] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const result = await runWorkoutActionSafely(() =>
        createCustomExercise({
          name: formData.get("name"),
          description: formData.get("description"),
          primaryMuscle: formData.get("primaryMuscle"),
          secondaryMuscles: formData.getAll("secondaryMuscles"),
          equipment: formData.get("equipment"),
          category: formData.get("category"),
          defaultMeasurementType: formData.get("defaultMeasurementType"),
          instructions: customInstructions,
        }),
      );
      if (!result.ok) {
        onFeedback(result.error, "alert");
        return;
      }
      onFeedback("Custom exercise created.");
      form.reset();
      setCustomInstructions("");
      onRefresh();
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-4 grid gap-3 rounded-2xl border border-blue-100 bg-cloud p-4 sm:grid-cols-2"
    >
      <label className="text-xs font-medium text-slate-600">
        Exercise name
        <input
          className={`${controlClass} mt-1`}
          name="name"
          disabled={pending || isPending}
          maxLength={120}
          required
        />
      </label>
      <label className="text-xs font-medium text-slate-600">
        Primary muscle
        <select className={`${controlClass} mt-1`} name="primaryMuscle" disabled={pending || isPending}>
          {muscleGroups.map((muscle) => (
            <option key={muscle} value={muscle}>
              {muscleLabels[muscle]}
            </option>
          ))}
        </select>
      </label>
      <fieldset disabled={pending || isPending} className="sm:col-span-2">
        <legend className="text-xs font-medium text-slate-600">
          Secondary muscle groups (optional)
        </legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {muscleGroups.map((muscle) => (
            <label
              key={muscle}
              className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-white px-2 text-xs text-deep-ocean"
            >
              <input
                type="checkbox"
                name="secondaryMuscles"
                value={muscle}
                className="size-4 accent-electric"
              />
              {muscleLabels[muscle]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="text-xs font-medium text-slate-600">
        Equipment
        <select className={`${controlClass} mt-1`} name="equipment" disabled={pending || isPending}>
          {equipmentOptions.map((item) => (
            <option key={item} value={item}>
              {equipmentLabels[item]}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs font-medium text-slate-600">
        Category
        <select className={`${controlClass} mt-1`} name="category" disabled={pending || isPending}>
          {categoryOptions.map((item) => (
            <option key={item} value={item}>
              {categoryLabels[item]}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs font-medium text-slate-600">
        Default set entry
        <select
          className={`${controlClass} mt-1`}
          name="defaultMeasurementType"
          disabled={pending || isPending}
        >
          <option value="reps_load">Repetitions and optional external load</option>
          <option value="bodyweight_reps">Bodyweight repetitions</option>
        </select>
      </label>
      <label className="text-xs font-medium text-slate-600 sm:col-span-2">
        Description (optional)
        <textarea
          className={`${controlClass} mt-1 min-h-20 py-2`}
          name="description"
          disabled={pending || isPending}
          maxLength={1000}
        />
      </label>
      <label className="text-xs font-medium text-slate-600 sm:col-span-2">
        Instructions (one step per line, optional)
        <textarea
          className={`${controlClass} mt-1 min-h-24 py-2`}
          value={customInstructions}
          disabled={pending || isPending}
          maxLength={2000}
          onChange={(event) => setCustomInstructions(event.target.value)}
        />
      </label>
      <div className="sm:col-span-2">
        <button
          type="submit"
          className={actionClass}
          disabled={pending || isPending}
        >
          {isPending ? "Creating…" : "Create exercise"}
        </button>
      </div>
    </form>
  );
}

function RestTimer({ workoutId, onDurationChange }: { workoutId: string; onDurationChange: (seconds: number) => void }) {
  const timer = useWorkoutRest(workoutId);
  const [customDuration, setCustomDuration] = useState<string>();
  const [now, setNow] = useState(0);
  const duration = customDuration ?? String(timer?.durationSeconds ?? 90);
  const selectedDuration = Number(duration);
  const running = timer?.phase === "running";
  const paused = timer?.phase === "paused";
  const finished = timer?.phase === "finished";
  const remainingSeconds = running
    ? Math.min(timer.durationSeconds, getRestSecondsRemaining(timer.endsAt, now))
    : paused ? Math.ceil(timer.remainingMs / 1000) : finished ? 0 : isValidRestDuration(selectedDuration) ? selectedDuration : 90;
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;

  useEffect(() => {
    if (timer?.phase !== "running") return;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current >= timer.endsAt) {
        finishWorkoutRest(workoutId, timer.endsAt);
      }
    };
    const firstTick = window.setTimeout(tick, 0);
    const timerId = window.setInterval(tick, 250);
    window.addEventListener("pageshow", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearTimeout(firstTick);
      window.clearInterval(timerId);
      window.removeEventListener("pageshow", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [timer, workoutId]);

  function start() {
    if (!isValidRestDuration(selectedDuration)) return;
    startWorkoutRest(workoutId, selectedDuration, Date.now());
  }

  function pause() {
    if (!running) return;
    writeWorkoutRest(workoutId, pauseRestTimer(timer, Date.now()));
  }

  function resume() {
    if (!paused) return;
    writeWorkoutRest(workoutId, {
      phase: "running",
      durationSeconds: timer.durationSeconds,
      endsAt: getResumedRestEndTimestamp(timer.remainingMs, Date.now()),
    });
  }
  return (
    <section
      aria-label="Rest timer"
      className={`rounded-2xl border p-4 sm:flex sm:items-center sm:justify-between sm:gap-4 ${
        finished
          ? "border-sky-300 bg-ice"
          : "border-blue-100 bg-cloud"
      }`}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-white text-electric">
          <Clock3 aria-hidden="true" size={19} />
        </span>
        <div>
          <h3 className="text-sm font-semibold text-midnight">Rest timer</h3>
          <p
            role="timer"
            aria-live="off"
            className="font-mono text-lg font-semibold tabular-nums text-deep-ocean"
          >
            {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
          </p>
          {finished && (
            <p role="status" className="text-xs font-medium text-deep-ocean">
              Rest complete — ready when you are.
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-0 sm:justify-end">
        {!running && !paused && (
          <label className="text-xs font-medium text-slate-600">
            Seconds
            <input
              className="ml-2 h-10 w-20 rounded-lg border border-blue-100 bg-white px-2 text-sm text-midnight"
              type="number"
              min={15}
              max={600}
              step={1}
              value={duration}
              onChange={(event) => {
                setCustomDuration(event.target.value);
                const seconds = Number(event.target.value);
                if (isValidRestDuration(seconds)) onDurationChange(seconds);
              }}
            />
          </label>
        )}
        {running ? (
          <button type="button" className={subtleButtonClass} onClick={pause}>
            Pause
          </button>
        ) : paused ? (
          <button type="button" className={actionClass} onClick={resume}>
            Resume
          </button>
        ) : (
          <button type="button" className={actionClass} onClick={start} disabled={!isValidRestDuration(selectedDuration)}>
            Start rest
          </button>
        )}
        <button type="button" className={subtleButtonClass} onClick={() => writeWorkoutRest(workoutId, null)}>
          Reset
        </button>
      </div>
    </section>
  );
}

function WorkoutHistoryCard({
  workout,
  weightUnit,
  pending,
  runAction,
}: {
  workout: WorkoutWithExercises;
  weightUnit: WeightUnit;
  pending: boolean;
  runAction: <T>(
    action: (input: unknown) => Promise<WorkoutActionResult<T>>,
    input: unknown,
    successMessage: string,
  ) => void;
}) {
  const router = useRouter();
  const stats = summarizeWorkouts([workout]);
  return (
    <article className="app-panel rounded-2xl border border-blue-100 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-slate-600">
            {formatDate(workout.started_at, workout.timezone)}
            {" · "}
            {formatDuration(
              getWorkoutDurationSeconds(workout.started_at, workout.completed_at),
            )}
          </p>
          <h3 className="mt-1 text-lg font-semibold text-midnight">
            {workout.name}
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            {workout.exercises.length} exercises · {stats.completedSets} sets ·{" "}
            {formatNumber(getVolumeInUnit(stats.externalLoadVolumeLb, weightUnit), 1)} {weightUnit === "lb" ? "lbs" : "kg"}·reps external volume
            {stats.bodyweightSets
              ? ` · ${stats.bodyweightSets} bodyweight sets`
              : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <form
            className="flex gap-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              runAction(
                renameWorkout,
                { workoutId: workout.id, updatedAt: workout.updated_at, name: formData.get("name") },
                "Workout renamed.",
              );
            }}
          >
            <label className="sr-only" htmlFor={`rename-${workout.id}`}>
              Rename workout
            </label>
            <input
              id={`rename-${workout.id}`}
              name="name"
              defaultValue={workout.name}
              maxLength={120}
              className="min-h-10 w-36 rounded-lg border border-blue-100 px-2 text-sm sm:w-44"
            />
            <button type="submit" className={subtleButtonClass} disabled={pending}>
              Rename
            </button>
          </form>
          <button
            type="button"
            aria-label={`Delete ${workout.name}`}
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-red-100 px-3 text-sm font-semibold text-red-700 hover:bg-red-50"
            disabled={pending}
            onClick={() => {
              if (window.confirm(`Delete "${workout.name}" and all recorded sets?`)) {
                runAction(
                  deleteWorkout,
                  { workoutId: workout.id, expectedStatus: "completed" },
                  "Workout deleted.",
                );
              }
            }}
          >
            <Trash2 aria-hidden="true" size={16} />
          </button>
        </div>
      </div>
      <details className="mt-4 border-t border-blue-50 pt-3">
        <summary className="min-h-10 cursor-pointer py-2 text-sm font-semibold text-electric">
          Review recorded sets
        </summary>
        <div className="mt-3 space-y-3">
          {workout.exercises.map((exercise) => (
            <div key={exercise.id}>
              <h4 className="mb-2 text-sm font-semibold text-midnight">
                {exercise.exercise_name_snapshot}
              </h4>
              {exercise.sets.length ? (
                <div className="space-y-2">
                  {exercise.sets.map((set) => (
                    <SetEditor
                      key={`${set.id}:${set.updated_at}:${weightUnit}`}
                      set={set}
                      weightUnit={weightUnit}
                      pending={pending}
                      onFeedback={() => {}}
                      onRefresh={() => router.refresh()}
                      readOnly={true}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-600">No sets recorded.</p>
              )}
            </div>
          ))}
        </div>
      </details>
    </article>
  );
}

function MetricCard({ label, value }: { label: string; value: string | number }) {
  return (
    <article className="app-panel rounded-2xl border border-blue-100 bg-white p-4 sm:p-5">
      <p className="text-xs font-medium text-slate-600">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-midnight">
        {value}
      </p>
    </article>
  );
}

function ProgressDetail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-1 font-medium text-deep-ocean">{value}</dd>
    </div>
  );
}

function EmptyCard({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-blue-200 bg-white p-5 text-sm leading-6 text-slate-600">
      {children}
    </p>
  );
}
