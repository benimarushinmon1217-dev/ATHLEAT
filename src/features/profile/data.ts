import type { SupabaseClient } from "@supabase/supabase-js";

import { addCalendarDays, getStartOfLocalDateUtc } from "@/lib/dates/local-date";
import type { Database } from "@/types/database";
import type {
  DailyTargetRecord,
  GoalRecord,
  ProfileRecords,
  ProfileWizardData,
} from "@/features/profile/form-types";

export async function loadActiveDailyTargets(
  supabase: SupabaseClient<Database>,
  userId: string,
) {
  const { data, error } = await supabase
    .from("daily_targets")
    .select("*")
    .eq("user_id", userId)
    .is("effective_to", null)
    .order("effective_from", { ascending: false })
    .limit(1)
    .maybeSingle();

  return {
    data: data as DailyTargetRecord | null,
    error,
  };
}

export function parseTargetHistoryPage(value: string | string[] | undefined) {
  const rawPage = Array.isArray(value) ? value[0] : value;
  const page = rawPage && /^\d+$/.test(rawPage) ? Number(rawPage) : 1;
  return Number.isSafeInteger(page) && page > 0 && page <= 1_000 ? page : 1;
}

export async function loadDailyTargetHistory(supabase: SupabaseClient<Database>, userId: string, requestedPage = 1) {
  const pageSize = 20;
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0
    ? Math.min(requestedPage, 1_000)
    : 1;
  const firstRow = (page - 1) * pageSize;
  const { data, error } = await supabase.from("daily_targets")
    .select("id,calories,protein_g,carbohydrates_g,fat_g,source,effective_from,effective_to")
    .eq("user_id", userId)
    .order("effective_from", { ascending: false })
    .order("id", { ascending: false })
    .range(firstRow, firstRow + pageSize);

  return {
    data: data?.slice(0, pageSize) ?? [],
    error,
    hasMore: (data?.length ?? 0) > pageSize,
  };
}

export async function loadDailyTargetsForDate(
  supabase: SupabaseClient<Database>,
  userId: string,
  localDate: string,
  timeZone: string,
) {
  const start = getStartOfLocalDateUtc(localDate, timeZone);
  const end = getStartOfLocalDateUtc(
    addCalendarDays(localDate, 1),
    timeZone,
  );
  const { data, error } = await supabase
    .from("daily_targets")
    .select("*")
    .eq("user_id", userId)
    .lt("effective_from", end.toISOString())
    .or(`effective_to.is.null,effective_to.gt.${start.toISOString()}`)
    .order("effective_from", { ascending: false })
    .limit(1)
    .maybeSingle();

  return {
    data: data as DailyTargetRecord | null,
    error,
  };
}

export async function loadNutritionContext(
  supabase: SupabaseClient<Database>,
  userId: string,
  localDate?: string,
) {
  const profileResult = await supabase
    .from("profiles")
    .select("timezone, onboarding_completed_at")
    .eq("id", userId)
    .maybeSingle();
  const profile = profileResult.data as
    | Pick<ProfileRecords, "timezone" | "onboarding_completed_at">
    | null;
  const targetsResult =
    localDate && profile
      ? await loadDailyTargetsForDate(
          supabase,
          userId,
          localDate,
          profile.timezone,
        )
      : await loadActiveDailyTargets(supabase, userId);

  return {
    profile,
    activeTargets: targetsResult.data,
    error: profileResult.error ?? targetsResult.error,
  };
}

export async function loadProfileWizardData(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<{ data: ProfileWizardData; error: string | null }> {
  const [profileResult, goalResult, targetsResult, measurementResult] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase
        .from("goals")
        .select("*")
        .eq("user_id", userId)
        .is("effective_to", null)
        .maybeSingle(),
      loadActiveDailyTargets(supabase, userId),
      supabase
        .from("body_measurements")
        .select("value")
        .eq("user_id", userId)
        .eq("measurement_type", "weight")
        .order("measured_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  const error =
    profileResult.error ??
    goalResult.error ??
    targetsResult.error ??
    measurementResult.error;

  return {
    data: {
      profile: profileResult.data as ProfileRecords | null,
      activeGoal: goalResult.data as GoalRecord | null,
      activeTargets: targetsResult.data,
      currentWeightKg:
        measurementResult.data?.value === undefined
          ? null
          : Number(measurementResult.data.value),
    },
    error: error
      ? "We couldn’t load your profile. Confirm the Phase 1 Supabase migration has been applied, then try again."
      : null,
  };
}
