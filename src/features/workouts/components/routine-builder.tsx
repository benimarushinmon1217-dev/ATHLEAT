"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { categoryOptions, equipmentOptions } from "@/domain/workouts/types";
import type { CustomExerciseRecord, ExerciseLibraryRecord, WeightUnit } from "@/domain/workouts/types";
import {
  hasUnsavedRoutineChanges,
  getRoutineLoadInput,
  getRoutineLoadInputStep,
  routineLoadInputToPounds,
  type RoutineDraftSnapshot,
} from "@/features/workouts/routine-form";
import { deleteWorkoutRoutine, saveWorkoutRoutine, startWorkoutRoutine } from "../routine-actions";
import type { WorkoutRoutine } from "../routine-data";
import { filterRoutineExerciseOptions } from "../routine-exercise-options";
import { workoutTemplates, type RoutineExerciseInput } from "../routine-schema";

const fieldClass = "min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground";
const buttonClass = "min-h-11 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-accent disabled:opacity-50";
type RoutineFeedback = { message: string; role: "status" | "alert" };
type RoutineDraftExercise = Omit<RoutineExerciseInput, "load"> & {
  loadLb: number | null;
};

function newExercise(source: RoutineExerciseInput["source"], exerciseId: string): RoutineDraftExercise {
  return { source, exerciseId, setCount: 3, repetitions: 8, loadLb: null, restSeconds: 90 };
}

export function RoutineBuilder({
  available, routines, library, custom, weightUnit, hasActiveWorkout,
}: {
  available: boolean;
  routines: WorkoutRoutine[];
  library: ExerciseLibraryRecord[];
  custom: CustomExerciseRecord[];
  weightUnit: WeightUnit;
  hasActiveWorkout: boolean;
}) {
  const router = useRouter();
  const routineRef = useRef<HTMLDetailsElement>(null);
  const [pending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string>();
  const [editingUpdatedAt, setEditingUpdatedAt] = useState<string>();
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [equipment, setEquipment] = useState("");
  const [exercises, setExercises] = useState<RoutineDraftExercise[]>([]);
  const [feedback, setFeedback] = useState<RoutineFeedback | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string>();
  const draftBaselineRef = useRef<RoutineDraftSnapshot<RoutineDraftExercise>>({ name: "", exercises: [] });
  const options = [
    ...library.map(({ id, name, category, equipment }) => ({ id, name, category, equipment, source: "library" as const })),
    ...custom.map(({ id, name, category, equipment }) => ({ id, name, category, equipment, source: "custom" as const })),
  ];
  const matchingOptions = filterRoutineExerciseOptions(options, exercises, { search, category, equipment });

  useEffect(() => {
    function openRoutinesFromHash() {
      if (window.location.hash === "#routine-title" && routineRef.current) {
        routineRef.current.open = true;
      }
    }

    openRoutinesFromHash();
    window.addEventListener("hashchange", openRoutinesFromHash);
    return () => window.removeEventListener("hashchange", openRoutinesFromHash);
  }, []);

  function reset() {
    draftBaselineRef.current = { name: "", exercises: [] };
    setEditingId(undefined);
    setEditingUpdatedAt(undefined);
    setName("");
    setExercises([]);
  }

  function openRoutine(routine: WorkoutRoutine, duplicate: boolean) {
    const currentDraft: RoutineDraftSnapshot<RoutineDraftExercise> = { id: editingId, name, exercises };
    const hasUnsavedChanges = hasUnsavedRoutineChanges(currentDraft, draftBaselineRef.current);
    if (hasUnsavedChanges && !window.confirm("Discard unsaved routine changes?")) return;
    const nextId = duplicate ? undefined : routine.id;
    const nextName = duplicate ? `${routine.name.slice(0, 115)} copy` : routine.name;
    const nextExercises: RoutineDraftExercise[] = routine.exercises.flatMap((exercise) => {
      const exerciseId = exercise.exercise_library_id ?? exercise.custom_exercise_id;
      if (!exerciseId) return [];
      return [{
        exerciseId,
        source: exercise.exercise_library_id ? "library" : "custom",
        setCount: exercise.set_count,
        repetitions: exercise.repetitions,
        loadLb: exercise.load_lb,
        restSeconds: exercise.rest_seconds,
      }];
    });
    draftBaselineRef.current = { id: nextId, name: nextName, exercises: nextExercises };
    setEditingId(nextId);
    setEditingUpdatedAt(duplicate ? undefined : routine.updated_at);
    setName(nextName);
    setExercises(nextExercises);
    setFeedback(null);
  }

  function move(index: number, direction: -1 | 1) {
    setExercises((current) => {
      const next = [...current];
      const destination = index + direction;
      [next[index], next[destination]] = [next[destination], next[index]];
      return next;
    });
  }

  function patch(index: number, change: Partial<RoutineDraftExercise>) {
    setExercises((current) => current.map((exercise, position) =>
      position === index ? { ...exercise, ...change } : exercise,
    ));
  }

  function run(action: () => Promise<{ error?: string }>, message: string, onSuccess?: () => void) {
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (result.error) {
          setFeedback({ message: result.error, role: "alert" });
          return;
        }
        onSuccess?.();
        setFeedback({ message, role: "status" });
        router.refresh();
      } catch {
        setFeedback({
          message: "Training is temporarily unavailable. Check your connection and try again.",
          role: "alert",
        });
      }
    });
  }

  if (!available) return <p id="routine-title" role="alert" className="mx-auto max-w-6xl rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">Saved routines are unavailable. Try again later.</p>;

  return (
    <details ref={routineRef} id="routine-panel" aria-labelledby="routine-title" className="mx-auto my-5 max-w-6xl rounded-2xl border border-border bg-card p-4 sm:p-6">
      <summary id="routine-title" className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-semibold text-foreground">
        <span>Workout routines</span>
        <span className="text-sm font-normal text-muted-foreground">
          {routines.length ? `${routines.length} saved` : "Optional"}
        </span>
      </summary>
      <div className="mt-4 space-y-4">
      {feedback && <p role={feedback.role} className="text-sm text-muted-foreground">{feedback.message}</p>}
      {routines.length > 0 && (
        <ul className="divide-y divide-border">
          {routines.map((routine) => (
            <li key={routine.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div><strong>{routine.name}</strong><p className="text-sm text-muted-foreground">{routine.exercises.length} exercises</p></div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={buttonClass} disabled={pending || hasActiveWorkout} onClick={() => run(() => startWorkoutRoutine(routine.id), "Workout started.")}>Start</button>
                <button type="button" className={buttonClass} disabled={pending} onClick={() => openRoutine(routine, false)}>Edit</button>
                <button type="button" className={buttonClass} disabled={pending} onClick={() => openRoutine(routine, true)}>Duplicate</button>
                {confirmDelete === routine.id ? (
                  <>
                    <button type="button" className={buttonClass} disabled={pending} onClick={() => run(() => deleteWorkoutRoutine({
                      id: routine.id,
                      expectedUpdatedAt: routine.updated_at,
                    }), "Routine deleted.", () => {
                      setConfirmDelete(undefined);
                      if (editingId === routine.id) reset();
                    })}>Confirm delete</button>
                    <button type="button" className={buttonClass} disabled={pending} onClick={() => setConfirmDelete(undefined)}>Cancel</button>
                  </>
                ) : <button type="button" className={buttonClass} disabled={pending} onClick={() => setConfirmDelete(routine.id)}>Delete</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {hasActiveWorkout && routines.length > 0 && <p className="text-sm text-muted-foreground">Finish or remove the current workout to start a routine.</p>}
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        run(() => saveWorkoutRoutine({
          id: editingId,
          expectedUpdatedAt: editingUpdatedAt,
          name,
          unit: "lb",
          exercises: exercises.map(({ loadLb, ...exercise }) => ({
            ...exercise,
            load: loadLb,
          })),
        }), editingId ? "Routine updated." : "Routine saved.", reset);
      }}>
        <fieldset disabled={pending} className="space-y-4">
          <legend className="mb-2 font-semibold">{editingId ? "Edit routine" : "Create a routine"}</legend>
          <label className="block text-sm font-medium">
            Routine name
            <input className={fieldClass} required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="block text-sm font-medium">
            Start with a template
            <select className={fieldClass} value="" onChange={(event) => {
              const template = workoutTemplates.find((entry) => entry.name === event.target.value);
              if (!template) return;
              const matches = template.slugs.map((slug) => library.find((exercise) => exercise.slug === slug));
              if (matches.some((exercise) => !exercise)) {
                setFeedback({ message: "Some exercises in this template are unavailable.", role: "alert" });
                return;
              }
              setEditingId(undefined);
              setEditingUpdatedAt(undefined);
              setName(template.name);
              setExercises(matches.flatMap((exercise) => exercise ? [newExercise("library", exercise.id)] : []));
              setFeedback(null);
            }}>
              <option value="">Select a template</option>
              {workoutTemplates.map((template) => <option key={template.name}>{template.name}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Find an exercise
            <input className={fieldClass} type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <details className="rounded-lg border border-border px-3">
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Exercise filters</summary>
            <div className="grid gap-2 pb-3 sm:grid-cols-2">
              <label className="text-sm">
                Category
                <select className={fieldClass} value={category} onChange={(event) => setCategory(event.target.value)}>
                  <option value="">All categories</option>
                  {categoryOptions.map((option) => <option key={option} value={option}>{option.replaceAll("_", " ")}</option>)}
                </select>
              </label>
              <label className="text-sm">
                Equipment
                <select className={fieldClass} value={equipment} onChange={(event) => setEquipment(event.target.value)}>
                  <option value="">All equipment</option>
                  {equipmentOptions.map((option) => <option key={option} value={option}>{option.replaceAll("_", " ")}</option>)}
                </select>
              </label>
            </div>
          </details>
          <label className="block text-sm font-medium">
            Add an exercise
            <select className={fieldClass} disabled={exercises.length >= 16} value="" onChange={(event) => {
              const selected = matchingOptions.find((option) => `${option.source}:${option.id}` === event.target.value);
              if (selected) setExercises((current) => [...current, newExercise(selected.source, selected.id)]);
            }}>
              <option value="">{matchingOptions.length ? "Select an exercise" : "No matching exercises"}</option>
              {matchingOptions.map((option) => <option key={`${option.source}:${option.id}`} value={`${option.source}:${option.id}`}>{option.name}{option.source === "custom" ? " (custom)" : ""}</option>)}
            </select>
          </label>
          <ol className="space-y-3">
            {exercises.map((exercise, index) => {
              const exerciseName = options.find((option) => option.id === exercise.exerciseId && option.source === exercise.source)?.name ?? "Unavailable exercise";
              return (
                <li key={`${exercise.source}:${exercise.exerciseId}`} className="space-y-2 rounded-xl border border-border p-3">
                  <h3 className="font-medium">{exerciseName}</h3>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <label className="text-sm">Sets<input className={fieldClass} type="number" required min={1} max={16} value={exercise.setCount || ""} onChange={(event) => patch(index, { setCount: Number(event.target.value) })} /></label>
                    <label className="text-sm">Reps<input className={fieldClass} type="number" required min={1} max={1000} value={exercise.repetitions || ""} onChange={(event) => patch(index, { repetitions: Number(event.target.value) })} /></label>
                    <label className="text-sm">Load ({weightUnit})<input className={fieldClass} type="number" min={0} max={weightUnit === "kg" ? 10000 : 22046.226} step={getRoutineLoadInputStep(weightUnit)} value={getRoutineLoadInput(exercise.loadLb, weightUnit) ?? ""} onChange={(event) => patch(index, { loadLb: routineLoadInputToPounds(event.target.value === "" ? null : Number(event.target.value), weightUnit) })} /></label>
                    <label className="text-sm">Rest (seconds)<input className={fieldClass} type="number" required min={15} max={600} value={exercise.restSeconds || ""} onChange={(event) => patch(index, { restSeconds: Number(event.target.value) })} /></label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={buttonClass} disabled={index === 0} aria-label={`Move ${exerciseName} up`} onClick={() => move(index, -1)}>Move up</button>
                    <button type="button" className={buttonClass} disabled={index === exercises.length - 1} aria-label={`Move ${exerciseName} down`} onClick={() => move(index, 1)}>Move down</button>
                    <button type="button" className={buttonClass} aria-label={`Remove ${exerciseName}`} onClick={() => setExercises((current) => current.filter((_, position) => position !== index))}>Remove</button>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={buttonClass} disabled={exercises.length === 0}>{pending ? "Working…" : "Save routine"}</button>
            {(editingId || name || exercises.length > 0) && <button type="button" className={buttonClass} onClick={() => {
              if (window.confirm("Clear this routine draft?")) reset();
            }}>Clear</button>}
          </div>
        </fieldset>
      </form>
      </div>
    </details>
  );
}
