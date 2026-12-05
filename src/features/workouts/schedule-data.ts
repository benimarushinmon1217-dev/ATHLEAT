import type { SupabaseClient } from "@supabase/supabase-js";

import { getWorkoutScheduleStatus, type WorkoutScheduleStatus } from "@/domain/workouts/schedule";
import type { Database } from "@/types/database";

type WorkoutScheduleRow = Database["public"]["Tables"]["workout_schedule"]["Row"];

export type WorkoutScheduleEntry = Omit<WorkoutScheduleRow, "user_id" | "created_at" | "skipped"> & {
  status: WorkoutScheduleStatus;
};

export async function loadWorkoutSchedule(
  supabase: SupabaseClient<Database>,
  userId: string,
  start: string,
  end: string,
  today: string,
): Promise<{ available: boolean; entries: WorkoutScheduleEntry[] }> {
  const schedule = await supabase
    .from("workout_schedule")
    .select("id,local_date,kind,routine_id,routine_name,skipped,workout_id")
    .eq("user_id", userId)
    .gte("local_date", start)
    .lte("local_date", end)
    .order("local_date");
  if (schedule.error) return { available: false, entries: [] };

  const rows = schedule.data ?? [];
  const workoutIds = rows.flatMap(({ workout_id }) => workout_id ? [workout_id] : []);
  const workouts = workoutIds.length > 0 ? await supabase
    .from("workouts").select("id,status").eq("user_id", userId).in("id", workoutIds)
    : { data: [], error: null };
  if (workouts.error) return { available: false, entries: [] };

  const statusByWorkout = new Map((workouts.data ?? []).map(({ id, status }) => [id, status]));
  return {
    available: true,
    entries: rows.map((row) => ({
      id: row.id,
      local_date: row.local_date,
      kind: row.kind,
      routine_id: row.routine_id,
      routine_name: row.routine_name,
      workout_id: row.workout_id,
      status: getWorkoutScheduleStatus(row, today, row.workout_id ? statusByWorkout.get(row.workout_id) : undefined),
    })),
  };
}
