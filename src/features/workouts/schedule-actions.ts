"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getWeeklyScheduleDates } from "@/domain/workouts/schedule";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { addCalendarDays, getLocalDateForTimeZone, isValidLocalDate } from "@/lib/dates/local-date";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const localDate = z.string().refine(isValidLocalDate);
const createSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("rest"), localDate, weeks: z.number().int().min(1).max(12) }),
  z.object({ kind: z.literal("workout"), localDate, weeks: z.number().int().min(1).max(12), routineId: z.uuid() }),
]);
const changeSchema = z.discriminatedUnion("change", [
  z.object({ id: z.uuid(), change: z.literal("move"), localDate, previousLocalDate: localDate }),
  z.object({ id: z.uuid(), change: z.literal("skip") }),
  z.object({ id: z.uuid(), change: z.literal("restore") }),
  z.object({
    id: z.uuid(), change: z.literal("remove"), previousLocalDate: localDate,
    previousKind: z.enum(["rest", "workout"]), previousSkipped: z.boolean(),
  }),
]);

function refreshSchedule() {
  revalidatePath("/workouts");
  revalidatePath("/");
  revalidatePath("/calendar");
}

async function getScheduleUser() {
  const user = await getAuthenticatedUser();
  if (!user) return null;
  return { userId: user.id, supabase: await createSupabaseServerClient() };
}

async function getScheduleToday(context: NonNullable<Awaited<ReturnType<typeof getScheduleUser>>>) {
  const { data, error } = await context.supabase.from("profiles")
    .select("timezone,onboarding_completed_at")
    .eq("id", context.userId)
    .maybeSingle();
  return !error && data?.onboarding_completed_at
    ? getLocalDateForTimeZone(new Date(), data.timezone)
    : null;
}

export async function createWorkoutSchedule(input: unknown) {
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return { error: "Choose a date, a plan, and between one and twelve weeks." };
  const context = await getScheduleUser();
  if (!context) return { error: "Sign in to schedule training." };
  const today = await getScheduleToday(context);
  if (!today) return { error: "Complete your profile before scheduling training." };
  const { kind, localDate, weeks } = parsed.data;
  const dates = getWeeklyScheduleDates(localDate, weeks);
  if (!dates.length || localDate < today || dates[dates.length - 1] > addCalendarDays(today, 365)) {
    return { error: "Choose dates from today through the next 365 days." };
  }

  let routine: { id: string; name: string } | null = null;
  if (kind === "workout") {
    const { data, error } = await context.supabase.from("workout_routines")
      .select("id,name").eq("id", parsed.data.routineId).eq("user_id", context.userId).maybeSingle();
    if (error || !data) return { error: "Choose one of your saved workout routines." };
    routine = data;
  }

  const { error } = await context.supabase.from("workout_schedule").insert(dates.map((date) => ({
    user_id: context.userId,
    local_date: date,
    kind,
    routine_id: routine?.id ?? null,
    routine_name: routine?.name ?? null,
  })));
  if (error?.code === "23505") return { error: "A plan already exists on at least one selected date. No plans were added." };
  if (error) return { error: "The training schedule could not be saved." };
  refreshSchedule();
  return {};
}

export async function changeWorkoutSchedule(input: unknown) {
  const parsed = changeSchema.safeParse(input);
  if (!parsed.success) return { error: "Choose a valid training schedule entry." };
  const context = await getScheduleUser();
  if (!context) return { error: "Sign in to update your schedule." };
  const { supabase, userId } = context;
  const change = parsed.data;
  const table = supabase.from("workout_schedule");
  let query;
  switch (change.change) {
    case "move": {
      const today = await getScheduleToday(context);
      if (!today || change.localDate < today || change.localDate > addCalendarDays(today, 365)) {
        return { error: "Choose a date from today through the next 365 days." };
      }
      query = table.update({ local_date: change.localDate })
        .eq("local_date", change.previousLocalDate).eq("skipped", false);
      break;
    }
    case "skip":
    case "restore":
      query = table.update({ skipped: change.change === "skip" })
        .eq("kind", "workout")
        .eq("skipped", change.change === "restore");
      break;
    case "remove":
      query = table.delete()
        .eq("local_date", change.previousLocalDate)
        .eq("kind", change.previousKind)
        .eq("skipped", change.previousSkipped);
      break;
  }
  const { data, error } = await query.eq("id", change.id).eq("user_id", userId).is("workout_id", null).select("id").maybeSingle();
  if (error?.code === "23505") return { error: "A training plan already exists on that date." };
  if (error || !data) return { error: "The plan could not be updated. Refresh the training schedule and try again." };
  refreshSchedule();
  return {};
}

export async function startScheduledWorkout(input: unknown) {
  const id = z.uuid().safeParse(input);
  if (!id.success) return { error: "Choose a valid scheduled workout." };
  const context = await getScheduleUser();
  if (!context) return { error: "Sign in to start your scheduled workout." };
  const { data, error } = await context.supabase.rpc("start_scheduled_workout", { p_id: id.data });
  if (error?.code === "23505") return { error: "Finish or remove your current workout before starting another." };
  if (error || !data) return { error: "This scheduled workout could not be started. Check the date and routine and try again." };
  refreshSchedule();
  return { id: data };
}
