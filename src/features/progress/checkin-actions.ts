"use server";

import { revalidatePath } from "next/cache";

import { checkinIdSchema, createCheckinSchema } from "@/features/progress/checkin-schemas";
import { getLocalDateForTimeZone } from "@/lib/dates/local-date";
import {
  inchesToCentimeters,
  roundTo,
  weightToKilograms,
} from "@/lib/units/conversions";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type CheckinActionResult =
  | { ok: true; data?: { id: string } }
  | { ok: false; error: string };

function failure(error: string): CheckinActionResult {
  return { ok: false, error };
}

async function loadCheckinProfile(userId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("timezone,preferred_units")
    .eq("id", userId)
    .maybeSingle();
  if (error || !profile) return null;
  return { supabase, profile };
}

function rpcErrorMessage(error: { code?: string }) {
  if (error.code === "23505") {
    return "A measurement record already exists for that date. Choose a different date to avoid overwriting it.";
  }
  if (error.code === "PGRST202" || error.code === "42883") {
    return "Check-in database functions are not available. Verify the deployed schema and refresh the Supabase schema cache.";
  }
  return "The check-in could not be saved. Check your entries and try again.";
}

export async function saveBodyProgressCheckin(
  input: unknown,
  checkInId?: string,
): Promise<CheckinActionResult> {
  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");
  if (checkInId && !checkinIdSchema.safeParse({ checkInId }).success) {
    return failure("Select a valid check-in.");
  }

  const loaded = await loadCheckinProfile(user.id);
  if (!loaded) return failure("Your measurement preferences could not be loaded.");
  const { supabase, profile } = loaded;
  const parsed = createCheckinSchema(profile.preferred_units).safeParse(input);
  if (!parsed.success) {
    return failure(
      parsed.error.issues[0]?.message ?? "Review the check-in details.",
    );
  }

  const today = getLocalDateForTimeZone(new Date(), profile.timezone);
  if (parsed.data.date > today) {
    return failure("Check-in date cannot be in the future.");
  }

  const params = {
    p_local_date: parsed.data.date,
    p_timezone: profile.timezone,
    p_weight_kg: roundTo(
      weightToKilograms(parsed.data.weight, profile.preferred_units),
      3,
    ),
    p_waist_cm:
      parsed.data.waist === null
        ? null
        : roundTo(
            profile.preferred_units === "metric"
              ? parsed.data.waist
              : inchesToCentimeters(parsed.data.waist),
            3,
          ),
    p_body_fat_percent:
      parsed.data.bodyFat === null ? null : roundTo(parsed.data.bodyFat, 3),
    p_notes: parsed.data.notes,
  };
  const { data, error } = checkInId
    ? await supabase.rpc("update_body_progress_checkin", {
        p_check_in_id: checkInId,
        ...params,
      })
    : await supabase.rpc("create_body_progress_checkin", params);

  if (error) return failure(rpcErrorMessage(error));
  revalidatePath("/progress");
  revalidatePath("/");
  revalidatePath("/calendar");
  return {
    ok: true,
    ...(typeof data === "string" ? { data: { id: data } } : {}),
  };
}

export async function deleteBodyProgressCheckin(
  input: unknown,
): Promise<CheckinActionResult> {
  const parsed = checkinIdSchema.safeParse(input);
  if (!parsed.success) return failure("Select a valid check-in.");
  const user = await getAuthenticatedUser();
  if (!user) return failure("Your session expired. Sign in and try again.");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("delete_body_progress_checkin", {
    p_check_in_id: parsed.data.checkInId,
  });
  if (error) {
    return failure(
      error.message.includes("not found")
        ? "That check-in could not be found."
        : "The check-in could not be deleted. Try again.",
    );
  }
  revalidatePath("/progress");
  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true };
}
