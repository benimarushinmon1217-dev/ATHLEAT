"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getLoadInPounds } from "@/domain/workouts/calculations";
import { getWorkoutWeightUnit } from "@/domain/workouts/types";
import { roundTo } from "@/lib/units/conversions";
import { isMissingWorkoutLoadPoundsColumn } from "@/features/workouts/data";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  addWorkoutExerciseSchema,
  addWorkoutSetSchema,
  createCustomExerciseSchema,
  deleteWorkoutSchema,
  deleteWorkoutSetSchema,
  finishWorkoutSchema,
  reorderWorkoutExerciseSchema,
  renameWorkoutSchema,
  saveWorkoutSetSchema,
  startWorkoutSchema,
  workoutExerciseChangeSchema,
} from "@/features/workouts/schemas";

export type WorkoutActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

const workoutWeightUnitSchema = z.enum(["metric", "imperial"]);

function failure(error: string): WorkoutActionResult<never> {
  return { ok: false, error };
}

function revalidateWorkouts() {
  revalidatePath("/workouts");
  revalidatePath("/");
  revalidatePath("/progress");
  revalidatePath("/calendar");
}

export async function saveTrainingWeightUnit(
  input: unknown,
): Promise<WorkoutActionResult<{ weightUnit: "kg" | "lb" }>> {
  const parsed = workoutWeightUnitSchema.safeParse(input);
  if (!parsed.success) return failure("Choose kg or lbs.");

  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");

  const supabase = await createSupabaseServerClient();
  const [profileResult, goalResult, targetResult, measurementResult] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "display_name,age_years,height_cm,timezone,onboarding_completed_at",
        )
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("goals")
        .select(
          "goal_type,current_weight_kg,target_weight_kg,goal_pace_kg_per_week,activity_level",
        )
        .eq("user_id", user.id)
        .is("effective_to", null)
        .maybeSingle(),
      supabase
        .from("daily_targets")
        .select(
          "calories,protein_g,carbohydrates_g,fat_g,source,calculation_method,calculation_inputs",
        )
        .eq("user_id", user.id)
        .is("effective_to", null)
        .maybeSingle(),
      supabase
        .from("body_measurements")
        .select("value")
        .eq("user_id", user.id)
        .eq("measurement_type", "weight")
        .order("measured_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  if (
    profileResult.error ||
    goalResult.error ||
    targetResult.error ||
    measurementResult.error
  ) {
    return failure("Your saved profile preferences could not be loaded.");
  }

  const profile = profileResult.data;
  const goal = goalResult.data;
  const target = targetResult.data;
  const currentWeightKg = Number(measurementResult.data?.value);
  if (
    !profile?.onboarding_completed_at ||
    profile.display_name === null ||
    profile.age_years === null ||
    profile.height_cm === null ||
    !goal ||
    !target ||
    !Number.isFinite(currentWeightKg) ||
    roundTo(currentWeightKg, 3) !== roundTo(goal.current_weight_kg, 3)
  ) {
    return failure(
      "Complete or reconcile your saved Profile & Goals before changing Training units.",
    );
  }

  const { error } = await supabase.rpc("save_profile_and_goals", {
    p_display_name: profile.display_name,
    p_age_years: profile.age_years,
    p_height_cm: profile.height_cm,
    p_timezone: profile.timezone,
    p_preferred_units: parsed.data,
    p_current_weight_kg: roundTo(currentWeightKg, 3),
    p_goal_type: goal.goal_type,
    p_target_weight_kg: goal.target_weight_kg,
    p_goal_pace_kg_per_week: goal.goal_pace_kg_per_week,
    p_activity_level: goal.activity_level,
    p_target_calories: target.calories,
    p_target_protein_g: target.protein_g,
    p_target_carbohydrates_g: target.carbohydrates_g,
    p_target_fat_g: target.fat_g,
    p_target_source: target.source,
    p_calculation_method: target.calculation_method,
    p_calculation_inputs: target.calculation_inputs,
  });
  if (error) return failure("Your Training unit preference could not be saved.");

  revalidatePath("/");
  revalidatePath("/settings/profile");
  revalidateWorkouts();
  return {
    ok: true,
    data: { weightUnit: getWorkoutWeightUnit(parsed.data) },
  };
}

async function getActiveWorkoutForExercise(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  userId: string,
  workoutExerciseId: string,
) {
  const { data: exercise, error: exerciseError } = await supabase
    .from("workout_exercises")
    .select("workout_id")
    .eq("id", workoutExerciseId)
    .eq("user_id", userId)
    .maybeSingle();
  if (exerciseError || !exercise) return null;

  const { data: workout, error } = await supabase
    .from("workouts")
    .select("id")
    .eq("id", exercise.workout_id)
    .eq("user_id", userId)
    .eq("status", "in_progress")
    .maybeSingle();
  return error || !workout ? null : workout.id;
}

async function getWorkoutForExercise(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  userId: string,
  workoutExerciseId: string,
) {
  const { data: exercise, error: exerciseError } = await supabase
    .from("workout_exercises")
    .select("workout_id")
    .eq("id", workoutExerciseId)
    .eq("user_id", userId)
    .maybeSingle();
  if (exerciseError || !exercise) return null;
  const { data: workout, error } = await supabase
    .from("workouts")
    .select("id")
    .eq("id", exercise.workout_id)
    .eq("user_id", userId)
    .maybeSingle();
  return error || !workout ? null : workout.id;
}

export async function startWorkout(
  input: unknown,
): Promise<WorkoutActionResult<{ id: string }>> {
  const parsed = startWorkoutSchema.safeParse(input);
  if (!parsed.success) {
    return failure(parsed.error.issues[0]?.message ?? "Enter a workout name.");
  }
  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");

  const supabase = await createSupabaseServerClient();
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("timezone, onboarding_completed_at")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || !profile) {
    return failure("Your profile timezone could not be loaded.");
  }
  if (!profile.onboarding_completed_at) {
    return failure("Complete your profile before starting a workout.");
  }

  const { data, error } = await supabase
    .from("workouts")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      timezone: profile.timezone,
    })
    .select("id")
    .single();
  if (error || !data) {
    return failure(
      "A workout could not be started. Finish or remove your current session, then try again.",
    );
  }
  revalidateWorkouts();
  return { ok: true, data: { id: data.id } };
}

export async function createCustomExercise(
  input: unknown,
): Promise<WorkoutActionResult<{ id: string }>> {
  const parsed = createCustomExerciseSchema.safeParse(input);
  if (!parsed.success) {
    return failure(parsed.error.issues[0]?.message ?? "Review the exercise.");
  }
  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("custom_exercises")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      description: parsed.data.description,
      primary_muscle: parsed.data.primaryMuscle,
      secondary_muscles: parsed.data.secondaryMuscles,
      equipment: parsed.data.equipment,
      category: parsed.data.category,
      instructions: parsed.data.instructions,
      default_measurement_type: parsed.data.defaultMeasurementType,
    })
    .select("id")
    .single();
  if (error || !data) {
    return failure("Your custom exercise could not be saved.");
  }
  revalidateWorkouts();
  return { ok: true, data: { id: data.id } };
}

export async function addWorkoutExercise(
  input: unknown,
): Promise<WorkoutActionResult> {
  const parsed = addWorkoutExerciseSchema.safeParse(input);
  if (!parsed.success) return failure("The exercise selection is invalid.");
  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");

  const supabase = await createSupabaseServerClient();
  const { data: workout, error: workoutError } = await supabase
    .from("workouts")
    .select("id")
    .eq("id", parsed.data.workoutId)
    .eq("user_id", user.id)
    .eq("status", "in_progress")
    .maybeSingle();
  if (workoutError || !workout) {
    return failure("That active workout could not be found.");
  }

  const exerciseQuery =
    parsed.data.source === "library"
      ? supabase
          .from("exercise_library")
          .select("id, name, primary_muscle, default_measurement_type")
          .eq("id", parsed.data.exerciseId)
          .maybeSingle()
      : supabase
          .from("custom_exercises")
          .select("id, name, primary_muscle, default_measurement_type")
          .eq("id", parsed.data.exerciseId)
          .eq("user_id", user.id)
          .maybeSingle();
  const { data: exercise, error: exerciseError } = await exerciseQuery;
  if (exerciseError || !exercise) {
    return failure("That exercise is no longer available.");
  }
  const { data: existing, error: existingError } = await supabase
    .from("workout_exercises")
    .select("position")
    .eq("workout_id", workout.id)
    .eq("user_id", user.id)
    .order("position", { ascending: false })
    .limit(1);
  if (existingError) {
    return failure("Exercise order could not be loaded.");
  }
  const position =
    existing && existing.length > 0 ? existing[0].position + 1 : 0;
  const { error } = await supabase.from("workout_exercises").insert({
    user_id: user.id,
    workout_id: workout.id,
    exercise_library_id:
      parsed.data.source === "library" ? exercise.id : null,
    custom_exercise_id: parsed.data.source === "custom" ? exercise.id : null,
    exercise_name_snapshot: exercise.name,
    primary_muscle_snapshot: exercise.primary_muscle,
    default_measurement_type_snapshot: exercise.default_measurement_type,
    position,
  });
  if (error) return failure("The exercise could not be added.");
  revalidateWorkouts();
  return { ok: true };
}

export async function addWorkoutSet(
  input: unknown,
): Promise<WorkoutActionResult> {
  const parsed = addWorkoutSetSchema.safeParse(input);
  if (!parsed.success) return failure("The workout exercise is invalid.");
  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");
  const supabase = await createSupabaseServerClient();
  const workoutId = await getActiveWorkoutForExercise(
    supabase,
    user.id,
    parsed.data.workoutExerciseId,
  );
  if (!workoutId) return failure("Sets can only be added to an active workout.");

  const { data: sets, error: setsError } = await supabase
    .from("workout_sets")
    .select("id,set_number,repetitions,load_lb,set_type")
    .eq("workout_exercise_id", parsed.data.workoutExerciseId)
    .eq("user_id", user.id);
  if (setsError) return failure("The set order could not be loaded.");
  const source = parsed.data.copySetId
    ? sets?.find(({ id }) => id === parsed.data.copySetId)
    : undefined;
  if (parsed.data.copySetId && !source) return failure("The original set could not be found.");
  const setNumber = Math.max(0, ...(sets ?? []).map((set) => set.set_number)) + 1;
  const { error } = await supabase.from("workout_sets").insert({
    user_id: user.id,
    workout_exercise_id: parsed.data.workoutExerciseId,
    set_number: setNumber,
    repetitions: source?.repetitions ?? 8,
    load_lb: source?.load_lb ?? null,
    set_type: source?.set_type ?? "working",
  });
  if (error) return failure("A set could not be added.");
  revalidateWorkouts();
  return { ok: true };
}

export async function saveWorkoutSet(
  input: unknown,
): Promise<WorkoutActionResult<{ newlyCompleted: boolean }>> {
  const parsed = saveWorkoutSetSchema.safeParse(input);
  if (!parsed.success) {
    return failure(parsed.error.issues[0]?.message ?? "Review the set details.");
  }
  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");
  const supabase = await createSupabaseServerClient();
  const { data: set, error: setError } = await supabase
    .from("workout_sets")
    .select("workout_exercise_id,completed,updated_at")
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (setError || !set) return failure("That set could not be found.");
  if (!(await getWorkoutForExercise(supabase, user.id, set.workout_exercise_id))) {
    return failure("That workout is no longer available.");
  }

  const { data: updated, error } = await supabase
    .from("workout_sets")
    .update({
      repetitions: parsed.data.repetitions,
      ...(parsed.data.load === undefined ? {} : {
        load_lb: parsed.data.load === null ? null : getLoadInPounds(parsed.data.load, parsed.data.unit),
      }),
      set_type: parsed.data.setType,
      notes: parsed.data.notes,
      completed: parsed.data.completed,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .eq("updated_at", parsed.data.updatedAt ?? set.updated_at)
    .select("id")
    .maybeSingle();
  if (error) {
    if (isMissingWorkoutLoadPoundsColumn(error)) {
      return failure(
        "Workout pounds storage migration is required. Apply 20261106220000_workout_loads_in_pounds.sql.",
      );
    }
    return failure("The set could not be saved.");
  }
  if (!updated) return failure("This set changed in another session. Refresh the workout and try again.");
  revalidateWorkouts();
  return { ok: true, data: { newlyCompleted: !set.completed && parsed.data.completed } };
}

export async function deleteWorkoutSet(
  input: unknown,
): Promise<WorkoutActionResult> {
  const parsed = deleteWorkoutSetSchema.safeParse(input);
  if (!parsed.success) return failure("The set identifier is invalid.");
  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");
  const supabase = await createSupabaseServerClient();
  const { data: set, error: setError } = await supabase
    .from("workout_sets")
    .select("id")
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (setError || !set) return failure("That set could not be found.");
  const { data, error } = await supabase
    .from("workout_sets")
    .delete()
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();
  if (error || !data) return failure("The set could not be deleted.");
  revalidateWorkouts();
  return { ok: true };
}

export async function removeWorkoutExercise(
  input: unknown,
): Promise<WorkoutActionResult> {
  const parsed = workoutExerciseChangeSchema.safeParse(input);
  if (!parsed.success) return failure("The exercise selection is invalid.");
  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");
  const supabase = await createSupabaseServerClient();
  const { data: workout, error: workoutError } = await supabase
    .from("workouts")
    .select("id")
    .eq("id", parsed.data.workoutId)
    .eq("user_id", user.id)
    .eq("status", "in_progress")
    .maybeSingle();
  if (workoutError || !workout) return failure("The active workout was not found.");
  const { data, error } = await supabase
    .from("workout_exercises")
    .delete()
    .eq("id", parsed.data.workoutExerciseId)
    .eq("workout_id", workout.id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();
  if (error || !data) return failure("The exercise could not be removed.");
  revalidateWorkouts();
  return { ok: true };
}

export async function moveWorkoutExercise(
  input: unknown,
): Promise<WorkoutActionResult> {
  const parsed = reorderWorkoutExerciseSchema.safeParse(input);
  if (!parsed.success) return failure("The exercise order is invalid.");
  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("move_workout_exercise", {
    p_workout_id: parsed.data.workoutId,
    p_exercise_id: parsed.data.workoutExerciseId,
    p_direction: parsed.data.direction,
  });
  if (error || !data) return failure("The exercise could not be reordered.");
  revalidateWorkouts();
  return { ok: true };
}

export async function finishWorkout(
  input: unknown,
): Promise<WorkoutActionResult> {
  const parsed = finishWorkoutSchema.safeParse(input);
  if (!parsed.success) return failure("The workout identifier is invalid.");
  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("workouts")
    .update({ status: "completed" })
    .eq("id", parsed.data.workoutId)
    .eq("user_id", user.id)
    .eq("status", "in_progress")
    .select("id")
    .maybeSingle();
  if (error) {
    if (
      error.message.includes("Complete at least one set before finishing a workout")
    ) {
      return failure("Complete at least one set before finishing this workout.");
    }
    return failure("The workout could not be finished. Refresh and try again.");
  }
  if (!data) return failure("The active workout could not be found. Refresh and try again.");
  revalidateWorkouts();
  return { ok: true };
}

export async function renameWorkout(
  input: unknown,
): Promise<WorkoutActionResult> {
  const parsed = renameWorkoutSchema.safeParse(input);
  if (!parsed.success) return failure(parsed.error.issues[0]?.message ?? "Enter a name.");
  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("workouts")
    .update({ name: parsed.data.name })
    .eq("id", parsed.data.workoutId)
    .eq("user_id", user.id)
    .eq("status", "completed")
    .select("id")
    .maybeSingle();
  if (error || !data) return failure("The workout could not be renamed.");
  revalidateWorkouts();
  return { ok: true };
}

export async function deleteWorkout(
  input: unknown,
): Promise<WorkoutActionResult> {
  const parsed = deleteWorkoutSchema.safeParse(input);
  if (!parsed.success) return failure("The workout identifier is invalid.");
  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("workouts")
    .delete()
    .eq("id", parsed.data.workoutId)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();
  if (error || !data) return failure("The workout could not be deleted.");
  revalidateWorkouts();
  return { ok: true };
}
