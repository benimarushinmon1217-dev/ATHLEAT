import type { FoodLog } from "@/domain/nutrition/types";
import { estimateNutritionTargets } from "@/domain/goals/nutrition-targets";
import { assessGoalTrend } from "@/domain/progress/adaptive-goals";
import { getCompletedReportBounds, summarizePeriodReport } from "@/domain/progress/period-report";
import {
  buildProgressAnalytics,
  getProgressDates,
  getProgressRangeStart,
  getProgressUtcBounds,
  type ProgressGoal,
  type ProgressMeasurement,
  type ProgressRange,
  type ProgressTarget,
} from "@/domain/progress/analytics";
import type { WorkoutExerciseRecord, WorkoutRecord, WorkoutSetRecord, WorkoutWithExercises } from "@/domain/workouts/types";
import {
  addCalendarDays,
  getLocalDateForTimeZone,
} from "@/lib/dates/local-date";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const QUERY_PAGE_SIZE = 500;
const QUERY_ID_BATCH_SIZE = 100;

async function fetchAllPages<T>(
  queryPage: (from: number, to: number) => PromiseLike<{
    data: T[] | null;
    error: unknown | null;
  }>,
) {
  const rows: T[] = [];
  for (let from = 0; ; from += QUERY_PAGE_SIZE) {
    const { data, error } = await queryPage(from, from + QUERY_PAGE_SIZE - 1);
    if (error) return { data: null, error };
    const page = data ?? [];
    rows.push(...page);
    if (page.length < QUERY_PAGE_SIZE) return { data: rows, error: null };
  }
}

export async function loadProgressData(
  supabase: SupabaseClient<Database>,
  userId: string,
  range: ProgressRange,
) {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("timezone, preferred_units, onboarding_completed_at, age_years, height_cm")
    .eq("id", userId)
    .maybeSingle();
  if (profileError || !profile) {
    return {
      error: profileError ?? new Error("The authenticated profile was not found."),
      profile: null,
      analytics: null,
      comparisonAnalytics: null,
      rangeDates: [],
    };
  }
  if (!profile.onboarding_completed_at) {
    return {
      error: null,
      profile,
      analytics: null,
      comparisonAnalytics: null,
      rangeDates: [],
    };
  }

  const today = getLocalDateForTimeZone(new Date(), profile.timezone);
  const requestedStartDate = getProgressRangeStart(today, range);
  const endDate = addCalendarDays(today, 1);
  const rangeLength =
    requestedStartDate === null
      ? null
      : (Date.parse(`${endDate}T00:00:00Z`) -
          Date.parse(`${requestedStartDate}T00:00:00Z`)) /
        86_400_000;
  const comparisonStartDate =
    requestedStartDate && rangeLength
      ? addCalendarDays(requestedStartDate, -rangeLength)
      : null;
  const reportBounds = getCompletedReportBounds(today);
  const projectedStartDate = comparisonStartDate ?? requestedStartDate;
  const queryStartDate = projectedStartDate === null
    ? null
    : [projectedStartDate, ...reportBounds.map((period) => period.start)].sort()[0]!;
  const bounds = {
    start: getProgressUtcBounds(
      queryStartDate,
      endDate,
      profile.timezone,
    ).start,
    end: getProgressUtcBounds(null, endDate, profile.timezone).end,
  };
  const goalsQuery = supabase
    .from("goals")
    .select("goal_type,current_weight_kg,target_weight_kg,effective_from,activity_level")
    .eq("user_id", userId)
    .is("effective_to", null)
    .order("effective_from", { ascending: false })
    .limit(1)
    .maybeSingle();
  const measurementRequest = (from: number, to: number) => {
    const query = supabase
      .from("body_measurements")
      .select(
        "id,check_in_id,check_in_date,notes,measurement_type,value,unit,measured_at",
      )
      .eq("user_id", userId);
    const filteredQuery = queryStartDate
      ? query.gte("measured_at", bounds.start!).lt("measured_at", bounds.end)
      : query.lt("measured_at", bounds.end);
    return filteredQuery
      .order("measured_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to);
  };
  const foodLogRequest = (from: number, to: number) => {
    const query = supabase
      .from("food_logs")
      .select("*")
      .eq("user_id", userId);
    const filteredQuery = queryStartDate
      ? query.gte("local_date", queryStartDate).lt("local_date", endDate)
      : query.lt("local_date", endDate);
    return filteredQuery
      .order("local_date", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to);
  };
  const targetsRequest = (from: number, to: number) => {
    let query = supabase
      .from("daily_targets")
      .select(
        "calories,protein_g,carbohydrates_g,fat_g,effective_from,effective_to",
      )
      .eq("user_id", userId)
      .lt("effective_from", bounds.end);
    if (queryStartDate) {
      query = query.or(
        `effective_to.is.null,effective_to.gt.${bounds.start}`,
      );
    }
    return query
      .order("effective_from", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to);
  };
  const workoutRequest = (from: number, to: number) => {
    const query = supabase
      .from("workouts")
      .select("*")
      .eq("user_id", userId)
      .eq("status", "completed");
    const filteredQuery = queryStartDate
      ? query.gte("completed_at", bounds.start!).lt("completed_at", bounds.end)
      : query.lt("completed_at", bounds.end);
    return filteredQuery
      .order("completed_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to);
  };

  const [
    measurementResult,
    goalsResult,
    targetsResult,
    foodLogResult,
    workoutResult,
  ] = await Promise.all([
    fetchAllPages(measurementRequest),
    goalsQuery,
    fetchAllPages(targetsRequest),
    fetchAllPages(foodLogRequest),
    fetchAllPages(workoutRequest),
  ]);
  const error =
    measurementResult.error ??
    goalsResult.error ??
    targetsResult.error ??
    foodLogResult.error ??
    workoutResult.error;
  if (error) {
    return {
      error,
      profile,
      analytics: null,
      comparisonAnalytics: null,
      rangeDates: [],
    };
  }

  const workoutRecords = (workoutResult.data ?? []) as WorkoutRecord[];
  const workoutIds = workoutRecords.map((workout) => workout.id);
  let workoutDetails: WorkoutWithExercises[] = [];
  if (workoutIds.length) {
    const exercises: WorkoutExerciseRecord[] = [];
    for (let index = 0; index < workoutIds.length; index += QUERY_ID_BATCH_SIZE) {
      const workoutIdBatch = workoutIds.slice(index, index + QUERY_ID_BATCH_SIZE);
      const exerciseResult = await fetchAllPages((from, to) =>
        supabase
          .from("workout_exercises")
          .select("*")
          .eq("user_id", userId)
          .in("workout_id", workoutIdBatch)
          .order("position", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      );
      if (exerciseResult.error) {
        return {
          error: exerciseResult.error,
          profile,
          analytics: null,
          comparisonAnalytics: null,
          rangeDates: [],
        };
      }
      exercises.push(...(exerciseResult.data ?? []) as WorkoutExerciseRecord[]);
    }
    const exerciseIds = exercises.map((exercise) => exercise.id);
    const sets: WorkoutSetRecord[] = [];
    for (let index = 0; index < exerciseIds.length; index += QUERY_ID_BATCH_SIZE) {
      const exerciseIdBatch = exerciseIds.slice(index, index + QUERY_ID_BATCH_SIZE);
      const setResult = await fetchAllPages((from, to) =>
        supabase
          .from("workout_sets")
          .select(
            "id,user_id,workout_exercise_id,set_number,repetitions,load_lb,set_type,completed,notes,created_at,updated_at",
          )
          .eq("user_id", userId)
          .in("workout_exercise_id", exerciseIdBatch)
          .order("set_number", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      );
      if (setResult.error) {
        return {
          error: setResult.error,
          profile,
          analytics: null,
          comparisonAnalytics: null,
          rangeDates: [],
        };
      }
      sets.push(...(setResult.data ?? []) as WorkoutSetRecord[]);
    }
    workoutDetails = workoutRecords.map((workout) => ({
      ...workout,
      exercises: exercises
        .filter((exercise) => exercise.workout_id === workout.id)
        .map((exercise) => ({
          ...exercise,
          sets: sets.filter(
            (set) => set.workout_exercise_id === exercise.id,
          ),
        })),
    }));
  }

  const measurements: ProgressMeasurement[] = (
    measurementResult.data ?? []
  ).map((measurement) => ({
    ...measurement,
    localDate:
      measurement.check_in_date ??
      getLocalDateForTimeZone(
        new Date(measurement.measured_at),
        profile.timezone,
      ),
  }));
  const foodLogs = (foodLogResult.data ?? []) as FoodLog[];
  const earliest = [
    ...measurements.map((measurement) => measurement.localDate),
    ...foodLogs.map((log) => log.local_date),
    ...workoutDetails.map((workout) =>
      getLocalDateForTimeZone(
        new Date(workout.completed_at!),
        profile.timezone,
      ),
    ),
  ].sort()[0];
  const startDate = requestedStartDate ?? earliest ?? today;
  const dates = getProgressDates(startDate, endDate);
  const activeGoal: ProgressGoal | null = goalsResult.data;
  const targets = (targetsResult.data ?? []) as ProgressTarget[];
  const analyticsInput = {
    timeZone: profile.timezone,
    measurements,
    goal: activeGoal,
    targets,
    foodLogs,
    workouts: workoutDetails,
  };
  const comparisonDates =
    comparisonStartDate && requestedStartDate
      ? getProgressDates(comparisonStartDate, requestedStartDate)
      : null;

  const analytics = buildProgressAnalytics({ dates, ...analyticsInput });
  const goalEffectiveFrom = goalsResult.data?.effective_from;
  const goalStart = goalEffectiveFrom
    ? getLocalDateForTimeZone(new Date(goalEffectiveFrom), profile.timezone)
    : null;
  const profileMaintenanceCalories =
    profile.age_years && profile.age_years >= 18 && profile.height_cm && goalsResult.data
      ? estimateNutritionTargets({
          ageYears: profile.age_years,
          heightCm: profile.height_cm,
          currentWeightKg: goalsResult.data.current_weight_kg,
          activityLevel: goalsResult.data.activity_level,
          goalType: "maintain",
          goalPaceKgPerWeek: 0,
        }).estimatedMaintenanceCalories
      : null;
  const goalTrend = assessGoalTrend({
    today,
    weightHistory: analytics.body.weightHistory,
    nutritionDays: analytics.nutrition.days,
    goal: activeGoal,
    goalStartDate: goalStart,
    profileMaintenanceCalories,
  });
  const reports = reportBounds.map((period) =>
    summarizePeriodReport(
      period,
      buildProgressAnalytics({
        ...analyticsInput,
        dates: getProgressDates(period.start, period.endExclusive),
        goal: goalStart !== null && goalStart <= period.start ? activeGoal : null,
      }),
    ),
  );

  return {
    error: null,
    profile,
    today,
    rangeDates: dates,
    analytics,
    goalTrend,
    profileMaintenanceCalories,
    reports,
    comparisonAnalytics: comparisonDates
      ? buildProgressAnalytics({
          dates: comparisonDates,
          ...analyticsInput,
        })
      : null,
  };
}
