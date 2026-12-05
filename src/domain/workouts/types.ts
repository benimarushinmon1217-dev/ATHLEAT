import type { Database } from "@/types/database";

export type ExerciseLibraryRecord =
  Database["public"]["Tables"]["exercise_library"]["Row"];
export type CustomExerciseRecord =
  Database["public"]["Tables"]["custom_exercises"]["Row"];
export type WorkoutRecord = Database["public"]["Tables"]["workouts"]["Row"];
export type WorkoutExerciseRecord =
  Database["public"]["Tables"]["workout_exercises"]["Row"];
export type WorkoutSetRecord =
  Database["public"]["Tables"]["workout_sets"]["Row"];
export type MuscleGroup = ExerciseLibraryRecord["primary_muscle"];
export type ExerciseEquipment = ExerciseLibraryRecord["equipment"];
export type ExerciseCategory = ExerciseLibraryRecord["category"];
export type MeasurementType =
  ExerciseLibraryRecord["default_measurement_type"];
export type WorkoutStatus = WorkoutRecord["status"];
export type WorkoutSetType = WorkoutSetRecord["set_type"];
export type WeightUnit = "kg" | "lb";

export function getWorkoutWeightUnit(
  preferredUnits: "metric" | "imperial",
): WeightUnit {
  return preferredUnits === "metric" ? "kg" : "lb";
}

export type WorkoutExerciseWithSets = WorkoutExerciseRecord & {
  sets: WorkoutSetRecord[];
};

export type WorkoutWithExercises = WorkoutRecord & {
  exercises: WorkoutExerciseWithSets[];
};

export type WorkoutSummary = {
  workoutsCompleted: number;
  completedSets: number;
  repetitions: number;
  externalLoadVolumeLb: number;
  bodyweightSets: number;
  durationSeconds: number;
};

export type ExerciseProgress = {
  key: string;
  name: string;
  date: string;
  timezone: string;
  bestLoadLb: number | null;
  repetitions: number;
  externalLoadVolumeLb: number;
  bodyweightSets: number;
};

export const muscleGroups: MuscleGroup[] = [
  "chest",
  "back",
  "shoulders",
  "biceps",
  "triceps",
  "forearms",
  "quadriceps",
  "hamstrings",
  "glutes",
  "calves",
  "core",
];

export const equipmentOptions: ExerciseEquipment[] = [
  "barbell",
  "dumbbell",
  "machine",
  "cable",
  "resistance_band",
  "bodyweight",
];

export const categoryOptions: ExerciseCategory[] = [
  "strength",
  "hypertrophy",
  "cardio",
  "bodyweight",
  "mobility",
];

export const setTypes: WorkoutSetType[] = [
  "warm_up",
  "working",
  "drop",
  "failure",
  "amrap",
];
