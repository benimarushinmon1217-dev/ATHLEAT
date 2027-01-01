import { z } from "zod";

import {
  categoryOptions,
  equipmentOptions,
  muscleGroups,
  setTypes,
} from "@/domain/workouts/types";

const numericText = z
  .string()
  .trim()
  .regex(/^\d+(?:\.\d+)?$/, "Enter a valid number.")
  .transform(Number);

export const startWorkoutSchema = z.object({
  name: z.string().trim().min(1).max(120),
});

export const createCustomExerciseSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).default(""),
  instructions: z
    .string()
    .max(2000)
    .default("")
    .transform((value) =>
      value
        .split(/\r?\n/)
        .map((instruction) => instruction.trim())
        .filter(Boolean)
        .slice(0, 20),
    ),
  primaryMuscle: z.enum(muscleGroups),
  secondaryMuscles: z.array(z.enum(muscleGroups)).max(10).default([]),
  equipment: z.enum(equipmentOptions),
  category: z.enum(categoryOptions),
  defaultMeasurementType: z.enum(["reps_load", "bodyweight_reps"]),
});

export const addWorkoutExerciseSchema = z.object({
  workoutId: z.string().uuid(),
  exerciseId: z.string().uuid(),
  source: z.enum(["library", "custom"]),
});

export const addWorkoutSetSchema = z.object({
  workoutExerciseId: z.string().uuid(),
  copySetId: z.string().uuid().optional(),
});

export const deleteWorkoutSetSchema = z.object({
  id: z.string().uuid(),
  updatedAt: z.iso.datetime({ offset: true }),
});

export const saveWorkoutSetSchema = z.object({
  id: z.string().uuid(),
  updatedAt: z.iso.datetime({ offset: true }),
  repetitions: numericText.pipe(z.number().int().min(1).max(1000)),
  load: z
    .string()
    .trim()
    .regex(/^(?:\d+(?:\.\d+)?|)$/, "Enter a valid load.")
    .transform((value) => (value === "" ? null : Number(value)))
    .pipe(z.number().min(0).max(22046.226).nullable())
    .optional(),
  unit: z.enum(["kg", "lb"]),
  setType: z.enum(setTypes),
  notes: z.string().trim().max(500).default(""),
  completed: z.boolean().default(false),
}).refine(({ unit, load }) => unit !== "kg" || load == null || load <= 10000, {
  message: "Enter a load of 10,000 kg or less.",
  path: ["load"],
});

export const finishWorkoutSchema = z.object({
  workoutId: z.string().uuid(),
});

export const renameWorkoutSchema = z.object({
  workoutId: z.string().uuid(),
  updatedAt: z.string().datetime({ offset: true }),
  name: z.string().trim().min(1).max(120),
});

export const deleteWorkoutSchema = z.object({
  workoutId: z.string().uuid(),
  expectedStatus: z.enum(["in_progress", "completed"]),
});

export const workoutExerciseChangeSchema = z.object({
  workoutId: z.string().uuid(),
  workoutExerciseId: z.string().uuid(),
});

export const reorderWorkoutExerciseSchema = workoutExerciseChangeSchema.extend({
  direction: z.union([z.literal(-1), z.literal(1)]),
});

export type CreateCustomExerciseInput = z.input<
  typeof createCustomExerciseSchema
>;
export type SaveWorkoutSetInput = z.input<typeof saveWorkoutSetSchema>;
