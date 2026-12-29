import "server-only";

import type { FoodLog } from "@/domain/nutrition/types";
import {
  buildProgressAnalytics,
  getProgressDates,
  getProgressUtcBounds,
  getProgressWorkoutUtcBounds,
  type ProgressGoal,
  type ProgressFoodLog,
  type ProgressMeasurement,
  type ProgressTarget,
} from "@/domain/progress/analytics";
import type {
  ExerciseLibraryRecord,
  WorkoutExerciseRecord,
  WorkoutRecord,
  WorkoutSetRecord,
  WorkoutWithExercises,
} from "@/domain/workouts/types";
import {
  addCalendarDays,
  getLocalDateForTimeZone,
} from "@/lib/dates/local-date";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { IntelligenceRequest } from "@/domain/intelligence/contracts";
import { getVolumeInUnit } from "@/domain/workouts/calculations";
import { summarizeFoodLogs } from "@/domain/nutrition/calculations";

type IntelligenceProfile = {
  age_years: number | null;
  height_cm: number | null;
  timezone: string;
  preferred_units: "metric" | "imperial";
};

type IntelligenceGoal = ProgressGoal & {
  goal_pace_kg_per_week: number;
  activity_level:
    | "sedentary"
    | "lightly_active"
    | "moderately_active"
    | "very_active"
    | "extremely_active";
};

type IntelligenceFoodLog = ProgressFoodLog &
  Pick<
    FoodLog,
    "id" | "food_name_snapshot" | "source" | "estimation_confidence"
  >;

type IntelligenceWorkoutRecord = Pick<
  WorkoutRecord,
  "id" | "user_id" | "status" | "started_at" | "completed_at" | "timezone"
>;

export class IntelligenceContextError extends Error {
  constructor() {
    super("Personalized fitness context could not be loaded.");
    this.name = "IntelligenceContextError";
  }
}

function getWeekStart(localDate: string) {
  const weekday = new Date(`${localDate}T12:00:00Z`).getUTCDay();
  return addCalendarDays(localDate, -((weekday + 6) % 7));
}

function displayWeight(valueKg: number, units: "metric" | "imperial") {
  return units === "metric"
    ? `${Number(valueKg.toFixed(1))} kg`
    : `${Number((valueKg * 2.2046226218).toFixed(1))} lb`;
}

function average(values: Array<number | null>) {
  const valid = values.filter((value): value is number => value !== null);
  return valid.length
    ? Math.round((valid.reduce((sum, value) => sum + value, 0) / valid.length) * 10) /
        10
    : null;
}

function serializeAnalytics(
  analytics: ReturnType<typeof buildProgressAnalytics>,
  preferredUnits: "metric" | "imperial",
  foodLogs: IntelligenceFoodLog[],
) {
  const mealTotals = summarizeFoodLogs(foodLogs);
  const savedCheckIns = analytics.body.checkIns.filter(
    (checkIn) => checkIn.editable,
  );
  const latestCheckIn = savedCheckIns[0];
  const previousCheckIn = savedCheckIns[1];
  const weeklyActivity = [];
  const dailyWorkoutByDate = new Map(
    analytics.workouts.daily.map((day) => [day.date, day]),
  );
  for (
    let index = 0;
    index < analytics.nutrition.days.length;
    index += 7
  ) {
    const week = analytics.nutrition.days.slice(index, index + 7);
    const activity = week.flatMap((day) => {
      const workout = dailyWorkoutByDate.get(day.date);
      return workout ? [workout] : [];
    });
    const volumeLbReps = activity.reduce(
      (sum, day) => sum + day.volumeLbReps,
      0,
    );
    weeklyActivity.push({
      startDate: week[0]?.date,
      endDate: week.at(-1)?.date,
      completedWorkouts: activity.reduce((sum, day) => sum + day.count, 0),
      externalLoadVolume:
        `${Math.round(
          getVolumeInUnit(
            volumeLbReps,
            preferredUnits === "metric" ? "kg" : "lb",
          ),
        )} ${preferredUnits === "metric" ? "kg" : "lb"}·reps`,
    });
  }
  const weeklyNutrition = [];
  for (let index = 0; index < analytics.nutrition.days.length; index += 7) {
    const week = analytics.nutrition.days.slice(index, index + 7);
    weeklyNutrition.push({
      startDate: week[0]?.date,
      endDate: week.at(-1)?.date,
      loggedDays: week.filter((day) => day.hasLogs).length,
      averageCaloriesOnCompleteLoggedDays: average(
        week.map((day) => (day.hasLogs ? day.calories : null)),
      ),
      averageProteinOnCompleteLoggedDays: average(
        week.map((day) => (day.hasLogs ? day.proteinG : null)),
      ),
    });
  }
  return {
    body: {
      checkIns: savedCheckIns.slice(0, 8).map((checkIn) => ({
        date: checkIn.date,
        weight:
          checkIn.weightKg === null
            ? null
            : displayWeight(checkIn.weightKg, preferredUnits),
        waistCm: checkIn.waistCm,
        bodyFatPercent: checkIn.bodyFatPercent,
      })),
      weightChange:
        analytics.body.weightChangeKg === null
          ? null
          : displayWeight(analytics.body.weightChangeKg, preferredUnits),
      waistChangeCm: analytics.body.latestMeasurements.waist.change,
      bodyFatChangePercentagePoints:
        analytics.body.latestMeasurements.body_fat.change,
      latestComparedWithPreviousCheckIn:
        latestCheckIn && previousCheckIn
          ? {
              fromDate: previousCheckIn.date,
              toDate: latestCheckIn.date,
              weightChange:
                latestCheckIn.weightKg === null ||
                previousCheckIn.weightKg === null
                  ? null
                  : displayWeight(
                      latestCheckIn.weightKg - previousCheckIn.weightKg,
                      preferredUnits,
                    ),
              waistChangeCm:
                latestCheckIn.waistCm === null ||
                previousCheckIn.waistCm === null
                  ? null
                  : latestCheckIn.waistCm - previousCheckIn.waistCm,
              bodyFatChangePercentagePoints:
                latestCheckIn.bodyFatPercent === null ||
                previousCheckIn.bodyFatPercent === null
                  ? null
                  : latestCheckIn.bodyFatPercent -
                    previousCheckIn.bodyFatPercent,
            }
          : null,
    },
    training: {
      completedWorkouts: analytics.workouts.completed,
      completedSets: analytics.workouts.sets,
      repetitions: analytics.workouts.repetitions,
      externalLoadVolume:
        analytics.workouts.volumeLbReps === 0
          ? 0
          : `${Math.round(
              getVolumeInUnit(
                analytics.workouts.volumeLbReps,
                preferredUnits === "metric" ? "kg" : "lb",
              ),
            )} ${preferredUnits === "metric" ? "kg" : "lb"}·reps`,
      workoutsPerWeek:
        Math.round(analytics.workouts.frequencyPerWeek * 10) / 10,
      mostFrequentExercises: analytics.workouts.mostFrequentExercises,
      exerciseProgression: analytics.workouts.progression
        .slice(-12)
        .map((point) => ({
          exercise: point.name,
          date: point.date.slice(0, 10),
          bestWorkingLoad:
            point.bestLoadLb === null
              ? null
              : displayWeight(
                  point.bestLoadLb / 2.2046226218,
                  preferredUnits,
                ),
          completedWorkingSetVolume: point.volumeLbReps,
        })),
      personalRecords: analytics.workouts.personalRecords.slice(0, 8).map(
        (record) => ({
          exercise: record.name,
          load: displayWeight(
            record.loadLb / 2.2046226218,
            preferredUnits,
          ),
        }),
      ),
      checkInCount: analytics.body.checkInCount,
      weeklyActivity,
    },
    nutrition: {
      loggedDays: analytics.nutrition.days.filter((day) => day.hasLogs).length,
      periodDays: analytics.nutrition.days.length,
      averageCaloriesOnCompleteLoggedDays:
        analytics.nutrition.averages.calories,
      averageProteinGOnCompleteLoggedDays:
        analytics.nutrition.averages.proteinG,
      averageCarbohydratesGOnCompleteLoggedDays:
        analytics.nutrition.averages.carbohydratesG,
      averageFatGOnCompleteLoggedDays: analytics.nutrition.averages.fatG,
      calorieTargetAdherencePercent: analytics.nutrition.adherencePercent,
      proteinTargetMetPercent: analytics.nutrition.proteinTargetPercent,
      daysWithKnownCalorieTarget: analytics.nutrition.adherenceDayCount,
      daysWithKnownProteinTarget:
        analytics.nutrition.proteinTargetDayCount,
      mealTypeTotals: Object.fromEntries(
        (["breakfast", "lunch", "dinner", "snack"] as const).map((meal) => {
          const mealLogs = foodLogs.filter((log) => log.meal_type === meal);
          const totals = mealTotals[meal];
          return [
            meal,
            {
              loggedEntries: mealLogs.length,
              proteinG:
                mealLogs.length === 0 || totals.incomplete.proteinG
                  ? null
                  : totals.values.proteinG,
            },
          ];
        }),
      ),
      weeklyTrends: weeklyNutrition,
    },
  };
}

export async function loadIntelligenceContext(
  supabase: SupabaseClient<Database>,
  userId: string,
  mode: IntelligenceRequest["mode"],
  dateRange: IntelligenceRequest["dateRange"] = "30d",
) {
  const profileResult = await supabase
    .from("profiles")
    .select("age_years,height_cm,timezone,preferred_units")
    .eq("id", userId)
    .maybeSingle();
  if (profileResult.error) throw new IntelligenceContextError();

  const profile = profileResult.data as IntelligenceProfile | null;
  const timeZone = profile?.timezone ?? "UTC";
  const preferredUnits = profile?.preferred_units ?? "metric";
  const today = getLocalDateForTimeZone(new Date(), timeZone);
  const isWeekly = mode === "weekly_report";
  const endDate = isWeekly ? getWeekStart(today) : addCalendarDays(today, 1);
  const startDate = isWeekly
    ? addCalendarDays(endDate, -7)
    : addCalendarDays(today, -(dateRange === "90d" ? 89 : 29));
  const dates = getProgressDates(startDate, endDate);
  const bounds = getProgressUtcBounds(startDate, endDate, timeZone);
  const workoutBounds = getProgressWorkoutUtcBounds(startDate, endDate, timeZone);
  const goalsPromise = supabase
    .from("goals")
    .select(
      "goal_type,current_weight_kg,target_weight_kg,goal_pace_kg_per_week,activity_level",
    )
    .eq("user_id", userId)
    .is("effective_to", null)
    .order("effective_from", { ascending: false })
    .limit(1)
    .maybeSingle();
  const measurementsPromise = supabase
    .from("body_measurements")
    .select(
      "id,check_in_id,check_in_date,measurement_type,value,unit,measured_at",
    )
    .eq("user_id", userId)
    .gte("measured_at", bounds.start!)
    .lt("measured_at", bounds.end)
    .order("measured_at", { ascending: true })
    .limit(500);
  const latestWeightPromise = supabase
    .from("body_measurements")
    .select("value,unit,measured_at")
    .eq("user_id", userId)
    .eq("measurement_type", "weight")
    .order("measured_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const targetsPromise = supabase
    .from("daily_targets")
    .select(
      "calories,protein_g,carbohydrates_g,fat_g,effective_from,effective_to",
    )
    .eq("user_id", userId)
    .lt("effective_from", bounds.end)
    .or(`effective_to.is.null,effective_to.gt.${bounds.start}`)
    .order("effective_from", { ascending: true })
    .limit(100);
  const foodLogsPromise = supabase
    .from("food_logs")
    .select(
      "id,food_name_snapshot,source,meal_type,calories,protein_g,carbohydrates_g,fat_g,estimation_confidence,local_date",
    )
    .eq("user_id", userId)
    .gte("local_date", startDate)
    .lt("local_date", endDate)
    .order("local_date", { ascending: true })
    .limit(1500);
  const workoutsPromise = supabase
    .from("workouts")
    .select("id,user_id,status,started_at,completed_at,timezone")
    .eq("user_id", userId)
    .eq("status", "completed")
    .gte("completed_at", workoutBounds.start!)
    .lt("completed_at", workoutBounds.end)
    .order("completed_at", { ascending: true })
    .limit(500);
  const inProgressWorkoutsPromise = supabase
    .from("workouts")
    .select("id")
    .eq("user_id", userId)
    .eq("status", "in_progress")
    .gte("started_at", bounds.start!)
    .lt("started_at", bounds.end)
    .limit(500);
  const [
    goalsResult,
    measurementsResult,
    latestWeightResult,
    targetsResult,
    foodLogsResult,
    workoutsResult,
    inProgressWorkoutsResult,
  ] = await Promise.all([
    goalsPromise,
    measurementsPromise,
    latestWeightPromise,
    targetsPromise,
    foodLogsPromise,
    workoutsPromise,
    inProgressWorkoutsPromise,
  ]);
  if (
    goalsResult.error ||
    measurementsResult.error ||
    latestWeightResult.error ||
    targetsResult.error ||
    foodLogsResult.error ||
    workoutsResult.error ||
    inProgressWorkoutsResult.error
  ) {
    throw new IntelligenceContextError();
  }
  if (
    (measurementsResult.data?.length ?? 0) >= 500 ||
    (targetsResult.data?.length ?? 0) >= 100 ||
    (foodLogsResult.data?.length ?? 0) >= 1500 ||
    (workoutsResult.data?.length ?? 0) >= 500 ||
    (inProgressWorkoutsResult.data?.length ?? 0) >= 500
  ) {
    throw new IntelligenceContextError();
  }

  const workoutRecords = (workoutsResult.data ?? []) as IntelligenceWorkoutRecord[];
  const workoutIds = workoutRecords.map((workout) => workout.id);
  let workouts: WorkoutWithExercises[] = [];
  if (workoutIds.length) {
    const exercisesResult = await supabase
      .from("workout_exercises")
      .select("*")
      .eq("user_id", userId)
      .in("workout_id", workoutIds)
      .order("position", { ascending: true })
      .limit(2000);
    if (exercisesResult.error) throw new IntelligenceContextError();
    if ((exercisesResult.data?.length ?? 0) >= 2000) {
      throw new IntelligenceContextError();
    }
    const exercises = (exercisesResult.data ?? []) as WorkoutExerciseRecord[];
    const exerciseIds = exercises.map((exercise) => exercise.id);
    const setsResult = exerciseIds.length
      ? await supabase
          .from("workout_sets")
          .select(
            "id,user_id,workout_exercise_id,set_number,repetitions,load_lb,set_type,completed,created_at,updated_at",
          )
          .eq("user_id", userId)
          .in("workout_exercise_id", exerciseIds)
          .order("set_number", { ascending: true })
          .limit(5000)
      : { data: [], error: null };
    if (setsResult.error) throw new IntelligenceContextError();
    if ((setsResult.data?.length ?? 0) >= 5000) {
      throw new IntelligenceContextError();
    }
    const sets = ((setsResult.data ?? []) as Omit<
      WorkoutSetRecord,
      "notes"
    >[]).map((set) => ({ ...set, notes: "" }));
    workouts = workoutRecords.map((workout) => ({
      ...workout,
      name: "Completed workout",
      notes: "",
      created_at: workout.started_at,
      updated_at: workout.completed_at ?? workout.started_at,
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
    measurementsResult.data ?? []
  ).map((measurement) => ({
    ...measurement,
    localDate:
      measurement.check_in_date ??
      getLocalDateForTimeZone(
        new Date(measurement.measured_at),
        timeZone,
      ),
  }));
  const foodLogs = (foodLogsResult.data ?? []) as IntelligenceFoodLog[];
  const goal = goalsResult.data as IntelligenceGoal | null;
  const targets = (targetsResult.data ?? []) as ProgressTarget[];
  const analytics = buildProgressAnalytics({
    dates,
    timeZone,
    measurements,
    goal,
    targets,
    foodLogs,
    workouts,
  });
  const latestWeight =
    latestWeightResult.data &&
    Number.isFinite(latestWeightResult.data.value) &&
    latestWeightResult.data.unit === "kg"
      ? displayWeight(latestWeightResult.data.value, preferredUnits)
      : null;
  const estimatedFoodLogCount = foodLogs.filter(
    (log) =>
      log.source === "ai_estimated" ||
      log.source === "user_estimated" ||
      log.estimation_confidence !== null,
  ).length;
  const foodSources = foodLogs.reduce<Record<string, number>>((counts, log) => {
    counts[log.source] = (counts[log.source] ?? 0) + 1;
    return counts;
  }, {});
  const frequentlyLoggedFoods = [...foodLogs.reduce((counts, log) => {
    const name = log.food_name_snapshot.trim().slice(0, 100);
    if (name) {
      const current = counts.get(name) ?? { entries: 0, estimatedEntries: 0 };
      current.entries += 1;
      if (
        log.source === "ai_estimated" ||
        log.source === "user_estimated" ||
        log.estimation_confidence !== null
      ) {
        current.estimatedEntries += 1;
      }
      counts.set(name, current);
    }
    return counts;
  }, new Map<string, { entries: number; estimatedEntries: number }>()).entries()]
    .map(([name, count]) => ({ name, ...count }))
    .sort((left, right) => right.entries - left.entries)
    .slice(0, 12);

  let exerciseOptions: Array<{
    name: string;
    equipment: string;
    primaryMuscle: string;
    category: string;
  }> = [];
  if (mode === "workout_recommendation") {
    const [libraryResult, customResult] = await Promise.all([
      supabase
        .from("exercise_library")
        .select("name,equipment,primary_muscle,category")
        .order("name", { ascending: true })
        .limit(100),
      supabase
        .from("custom_exercises")
        .select("name,equipment,primary_muscle,category")
        .eq("user_id", userId)
        .order("name", { ascending: true })
        .limit(100),
    ]);
    if (
      libraryResult.error ||
      customResult.error ||
      (libraryResult.data?.length ?? 0) >= 100 ||
      (customResult.data?.length ?? 0) >= 100
    ) {
      throw new IntelligenceContextError();
    }
    exerciseOptions = [
      ...((libraryResult.data ?? []) as Pick<
        ExerciseLibraryRecord,
        "name" | "equipment" | "primary_muscle" | "category"
      >[]),
      ...((customResult.data ?? []) as Array<{
        name: string;
        equipment: string;
        primary_muscle: string;
        category: string;
      }>),
    ].map((exercise) => ({
      name: exercise.name,
      equipment: exercise.equipment,
      primaryMuscle: exercise.primary_muscle,
      category: exercise.category,
    }));
  }

  return {
    profile: profile
      ? {
          ageYears: profile.age_years,
          heightCm: profile.height_cm,
          preferredUnits,
        }
      : null,
    goal: goal
      ? {
          type: goal.goal_type,
          currentWeight: displayWeight(
            goal.current_weight_kg,
            preferredUnits,
          ),
          targetWeight: displayWeight(
            goal.target_weight_kg,
            preferredUnits,
          ),
          pacePerWeek: displayWeight(
            goal.goal_pace_kg_per_week,
            preferredUnits,
          ),
          activityLevel: goal.activity_level,
        }
      : null,
    period: {
      startDate,
      endDate: addCalendarDays(endDate, -1),
      timeZone,
    },
    currentRecordedWeight:
      latestWeight,
    analytics: serializeAnalytics(analytics, preferredUnits, foodLogs),
    incompleteWorkoutRecords: inProgressWorkoutsResult.data?.length ?? 0,
    nutritionQuality: {
      foodLogCount: foodLogs.length,
      estimatedOrConfidenceTaggedLogCount: estimatedFoodLogCount,
      foodLogSources: foodSources,
      frequentlyLoggedFoods,
    },
    exerciseOptions,
  };
}
