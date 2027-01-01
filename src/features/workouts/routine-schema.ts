import { z } from "zod";

import { getLoadInPounds } from "@/domain/workouts/calculations";

const routineExerciseSchema = z.object({
  source: z.enum(["library", "custom"]),
  exerciseId: z.uuid(),
  setCount: z.number().int().min(1).max(16),
  repetitions: z.number().int().min(1).max(1000),
  load: z.number().min(0).max(22046.226).nullable(),
  restSeconds: z.number().int().min(15).max(600),
});

export const workoutRoutineSchema = z.object({
  id: z.uuid().optional(),
  expectedUpdatedAt: z.string().datetime({ offset: true }).optional(),
  name: z.string().trim().min(1).max(120),
  unit: z.enum(["kg", "lb"]),
  exercises: z.array(routineExerciseSchema).min(1).max(16),
})
  .refine(
    ({ id, expectedUpdatedAt }) => !id || Boolean(expectedUpdatedAt),
    {
      message: "Refresh your routines and try again.",
      path: ["expectedUpdatedAt"],
    },
  )
  .refine(
    ({ exercises }) => {
      const keys = exercises.map(
        ({ source, exerciseId }) => `${source}:${exerciseId}`,
      );
      return new Set(keys).size === keys.length;
    },
    {
      message: "Each exercise can appear once in a routine.",
      path: ["exercises"],
    },
  )
  .refine(
    ({ exercises, unit }) =>
      exercises.every(
        ({ load }) =>
          load === null || load <= (unit === "kg" ? 10000 : 22046.226),
      ),
    {
      message: "Enter a routine load within the supported range for its unit.",
      path: ["exercises"],
    },
  );

export type RoutineExerciseInput = z.input<typeof routineExerciseSchema>;

export function toRoutinePlan(routine: z.output<typeof workoutRoutineSchema>) {
  return routine.exercises.map((exercise) => ({
    libraryId: exercise.source === "library" ? exercise.exerciseId : null,
    customId: exercise.source === "custom" ? exercise.exerciseId : null,
    setCount: exercise.setCount,
    repetitions: exercise.repetitions,
    loadLb: exercise.load === null ? null : getLoadInPounds(exercise.load, routine.unit),
    restSeconds: exercise.restSeconds,
  }));
}

export const workoutTemplates = [
  { name: "Push", slugs: ["dumbbell-bench-press", "overhead-press", "cable-triceps-pressdown"] },
  { name: "Pull", slugs: ["lat-pulldown", "seated-cable-row", "dumbbell-biceps-curl"] },
  { name: "Legs", slugs: ["goblet-squat", "romanian-deadlift", "standing-calf-raise"] },
  { name: "Upper body", slugs: ["dumbbell-bench-press", "one-arm-dumbbell-row", "lateral-raise"] },
  { name: "Lower body", slugs: ["leg-press", "hip-thrust", "standing-calf-raise"] },
  { name: "Full body", slugs: ["goblet-squat", "push-up", "one-arm-dumbbell-row"] },
] as const;
