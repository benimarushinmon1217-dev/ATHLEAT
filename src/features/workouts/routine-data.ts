import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

type Routine = Database["public"]["Tables"]["workout_routines"]["Row"];
type RoutineExercise = Database["public"]["Tables"]["workout_routine_exercises"]["Row"];

export type WorkoutRoutine = Pick<Routine, "id" | "name" | "updated_at"> & {
  exercises: RoutineExercise[];
};

export async function loadWorkoutRoutines(supabase: SupabaseClient<Database>, userId: string) {
  const { data: routines, error } = await supabase
    .from("workout_routines")
    .select("id,name,updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .order("id")
    .limit(50);
  if (error) return { routines: [], available: false };
  if (!routines?.length) return { routines: [], available: true };

  const { data: exercises, error: exerciseError } = await supabase
    .from("workout_routine_exercises")
    .select("*")
    .eq("user_id", userId)
    .in("routine_id", routines.map(({ id }) => id))
    .order("position");
  if (exerciseError) return { routines: [], available: false };

  return {
    available: true,
    routines: routines.map((routine) => ({
      ...routine,
      exercises: (exercises ?? []).filter(({ routine_id }) => routine_id === routine.id),
    })),
  };
}
