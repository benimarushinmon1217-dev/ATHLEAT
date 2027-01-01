"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toRoutinePlan, workoutRoutineSchema } from "./routine-schema";

export async function saveWorkoutRoutine(input: unknown) {
  const parsed = workoutRoutineSchema.safeParse(input);
  if (!parsed.success) return { error: "Enter a name and valid settings for 1–16 distinct exercises." };
  if (!await getAuthenticatedUser()) return { error: "Sign in to save a routine." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("save_workout_routine", {
    p_id: parsed.data.id ?? null,
    p_name: parsed.data.name,
    p_exercises: toRoutinePlan(parsed.data),
    p_expected_updated_at: parsed.data.expectedUpdatedAt ?? null,
  });
  if (error?.code === "40001") {
    return { error: "This routine changed in another session. Refresh and try again." };
  }
  if (error || !data) return { error: "The routine could not be saved. Check the exercise selections and try again." };
  revalidatePath("/workouts");
  revalidatePath("/");
  return { id: data };
}

export async function deleteWorkoutRoutine(input: unknown) {
  const parsed = z.object({
    id: z.uuid(),
    expectedUpdatedAt: z.string().datetime({ offset: true }),
  }).safeParse(input);
  if (!parsed.success) return { error: "Refresh your routines and choose a valid routine." };
  const user = await getAuthenticatedUser();
  if (!user) return { error: "Sign in to remove a routine." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("workout_routines")
    .delete().eq("id", parsed.data.id).eq("user_id", user.id)
    .eq("updated_at", parsed.data.expectedUpdatedAt).select("id").maybeSingle();
  if (error) return { error: "The routine could not be removed." };
  if (!data) return { error: "This routine changed in another session. Refresh and try again." };
  revalidatePath("/workouts");
  revalidatePath("/");
  return { id: data.id };
}

export async function startWorkoutRoutine(input: unknown) {
  const id = z.uuid().safeParse(input);
  if (!id.success) return { error: "Choose a valid routine." };
  if (!await getAuthenticatedUser()) return { error: "Sign in to start a workout." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("start_workout_routine", { p_id: id.data });
  if (error?.code === "23505") return { error: "Finish or remove your current workout before starting a routine." };
  if (error || !data) return { error: "The routine could not be started. Reload Training and try again." };
  revalidatePath("/workouts");
  revalidatePath("/");
  return { id: data };
}
