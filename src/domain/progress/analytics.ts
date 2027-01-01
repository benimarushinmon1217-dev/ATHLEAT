import { summarizeWorkouts } from "@/domain/workouts/calculations";
import type {
  MuscleGroup,
  WorkoutSetRecord,
  WorkoutWithExercises,
} from "@/domain/workouts/types";
import { summarizeFoodLogs } from "@/domain/nutrition/calculations";
import type { FoodLog } from "@/domain/nutrition/types";
import {
  addCalendarDays,
  addCalendarMonths,
  getLocalDateForTimeZone,
  getStartOfLocalDateUtc,
} from "@/lib/dates/local-date";

export type ProgressRange = "7d" | "30d" | "90d" | "12m" | "all";

export type ProgressMeasurement = {
  id: string;
  check_in_id?: string | null;
  check_in_date?: string | null;
  notes?: string;
  measurement_type: "weight" | "waist" | "body_fat";
  value: number;
  unit: "kg" | "cm" | "percent";
  measured_at: string;
  localDate: string;
};

export type ProgressCheckin = {
  id: string;
  date: string;
  weightKg: number | null;
  waistCm: number | null;
  bodyFatPercent: number | null;
  notes: string;
  measuredAt: string;
  editable: boolean;
};

export type ProgressGoal = {
  goal_type: "lose" | "maintain" | "gain";
  current_weight_kg: number;
  target_weight_kg: number;
};

export type ProgressTarget = {
  calories: number;
  protein_g: number;
  carbohydrates_g: number;
  fat_g: number;
  effective_from: string;
  effective_to: string | null;
};

export type ProgressFoodLog = Pick<
  FoodLog,
  | "meal_type"
  | "calories"
  | "protein_g"
  | "carbohydrates_g"
  | "fat_g"
  | "local_date"
> & Partial<Pick<FoodLog, "source">>;

export type ProgressNutritionDay = {
  date: string;
  hasLogs: boolean;
  hasEstimatedCalories?: boolean;
  calories: number | null;
  proteinG: number | null;
  carbohydratesG: number | null;
  fatG: number | null;
  targetCalories: number | null;
  targetProteinG: number | null;
};

export type MuscleTrainingSession = {
  date: string;
  workoutId: string;
  workoutName: string;
  sets: number;
  volumeLbReps: number;
};

export type MuscleTraining = {
  muscle: MuscleGroup;
  sessions: MuscleTrainingSession[];
};

export type SecondaryMuscleTraining = {
  muscle: MuscleGroup;
  sessions: Array<Omit<MuscleTrainingSession, "volumeLbReps">>;
};

export type ProgressAnalytics = {
  body: {
    measurements: ProgressMeasurement[];
    checkIns: ProgressCheckin[];
    weightHistory: Array<{ date: string; valueKg: number }>;
    startingWeightKg: number | null;
    currentWeightKg: number | null;
    weightChangeKg: number | null;
    latestMeasurements: Record<
      "waist" | "body_fat",
      { current: number | null; change: number | null; unit: "cm" | "percent" }
    >;
    checkInCount: number;
  };
  workouts: {
    completed: number;
    sets: number;
    repetitions: number;
    volumeLbReps: number;
    bodyweightSets: number;
    frequencyPerWeek: number;
    averageVolumeLbRepsPerWorkout: number | null;
    daily: Array<{ date: string; count: number; volumeLbReps: number }>;
    weeklyCounts: Array<{ weekStart: string; count: number }>;
    muscleTraining: MuscleTraining[];
    secondaryMuscleTraining: SecondaryMuscleTraining[];
    mostFrequentExercises: Array<{
      key: string;
      name: string;
      sessions: number;
    }>;
    personalRecords: Array<{ name: string; loadLb: number }>;
    exerciseSessions: number;
    progression: Array<{
      key: string;
      name: string;
      date: string;
      bestLoadLb: number | null;
      volumeLbReps: number;
      repetitions: number;
    }>;
  };
  nutrition: {
    days: ProgressNutritionDay[];
    averages: {
      calories: number | null;
      proteinG: number | null;
      carbohydratesG: number | null;
      fatG: number | null;
    };
    averageDays: {
      calories: number;
      proteinG: number;
      carbohydratesG: number;
      fatG: number;
    };
    adherencePercent: number | null;
    adherenceDayCount: number;
    proteinTargetPercent: number | null;
    proteinTargetDayCount: number;
  };
  goal: {
    goalType: ProgressGoal["goal_type"] | null;
    startingWeightKg: number | null;
    currentWeightKg: number | null;
    targetWeightKg: number | null;
    progressPercent: number | null;
    remainingKg: number | null;
    status:
      | "progressing"
      | "moving_away"
      | "target_reached"
      | "maintaining"
      | "unavailable";
  };
};

export function getProgressRangeStart(
  localDate: string,
  range: ProgressRange,
) {
  const days =
    range === "7d"
      ? 7
      : range === "30d"
        ? 30
        : range === "90d"
          ? 90
          : null;
  if (range === "12m") return addCalendarMonths(localDate, -12);
  return days === null ? null : addCalendarDays(localDate, -(days - 1));
}

export function getProgressDates(startDate: string, endDate: string) {
  const dates: string[] = [];
  for (let date = startDate; date < endDate; date = addCalendarDays(date, 1)) {
    dates.push(date);
  }
  return dates;
}

function isValidSet(set: WorkoutSetRecord) {
  return (
    Number.isInteger(set.repetitions) &&
    set.repetitions > 0 &&
    (set.load_lb === null ||
      (Number.isFinite(set.load_lb) && set.load_lb >= 0))
  );
}

function validWorkouts(workouts: WorkoutWithExercises[]) {
  return workouts
    .filter(
      (workout) =>
        workout.status === "completed" &&
        workout.completed_at !== null &&
        Number.isFinite(Date.parse(workout.completed_at)),
    )
    .map((workout) => ({
      ...workout,
      exercises: workout.exercises.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.filter(
          (set) => set.completed && isValidSet(set),
        ),
      })),
    }));
}

function effectiveTargetForDate(
  date: string,
  timeZone: string,
  targets: ProgressTarget[],
) {
  const dayStart = getStartOfLocalDateUtc(date, timeZone).getTime();
  const nextDayStart = getStartOfLocalDateUtc(
    addCalendarDays(date, 1),
    timeZone,
  ).getTime();
  return (
    targets
      .filter((target) => {
        const from = Date.parse(target.effective_from);
        const to = target.effective_to
          ? Date.parse(target.effective_to)
          : Number.POSITIVE_INFINITY;
        return from < nextDayStart && to > dayStart;
      })
      .sort(
        (left, right) =>
          Date.parse(right.effective_from) - Date.parse(left.effective_from),
      )[0] ?? null
  );
}

function mean(values: number[]) {
  if (!values.length) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function goalMetrics(
  goal: ProgressGoal | null,
  currentWeightKg: number | null,
): ProgressAnalytics["goal"] {
  if (!goal || currentWeightKg === null) {
    return {
      goalType: goal?.goal_type ?? null,
      startingWeightKg: goal?.current_weight_kg ?? null,
      currentWeightKg,
      targetWeightKg: goal?.target_weight_kg ?? null,
      progressPercent: null,
      remainingKg: null,
      status: "unavailable",
    };
  }
  if (goal.goal_type === "maintain") {
    return {
      goalType: goal.goal_type,
      startingWeightKg: goal.current_weight_kg,
      currentWeightKg,
      targetWeightKg: goal.target_weight_kg,
      progressPercent: null,
      remainingKg: Math.abs(goal.target_weight_kg - currentWeightKg),
      status: "maintaining",
    };
  }

  const distance =
    goal.goal_type === "lose"
      ? goal.current_weight_kg - goal.target_weight_kg
      : goal.target_weight_kg - goal.current_weight_kg;
  if (distance <= 0) {
    return {
      goalType: goal.goal_type,
      startingWeightKg: goal.current_weight_kg,
      currentWeightKg,
      targetWeightKg: goal.target_weight_kg,
      progressPercent: null,
      remainingKg: null,
      status: "unavailable",
    };
  }
  const advanced =
    goal.goal_type === "lose"
      ? goal.current_weight_kg - currentWeightKg
      : currentWeightKg - goal.current_weight_kg;
  const progressPercent = (advanced / distance) * 100;
  const remainingKg =
    goal.goal_type === "lose"
      ? Math.max(0, currentWeightKg - goal.target_weight_kg)
      : Math.max(0, goal.target_weight_kg - currentWeightKg);
  return {
    goalType: goal.goal_type,
    startingWeightKg: goal.current_weight_kg,
    currentWeightKg,
    targetWeightKg: goal.target_weight_kg,
    progressPercent,
    remainingKg,
    status:
      progressPercent >= 100
        ? "target_reached"
        : progressPercent < 0
          ? "moving_away"
          : "progressing",
  };
}

export function getRollingWeightTrend(
  weightHistory: ProgressAnalytics["body"]["weightHistory"],
): Array<{ date: string; valueKg: number | null }> {
  const dailyWeights = new Map<string, number>();
  for (const { date, valueKg } of weightHistory) {
    // History is in measurement order. Keep the latest reading for each day.
    dailyWeights.set(date, valueKg);
  }

  return [...dailyWeights.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date]) => {
      const values = getProgressDates(
        addCalendarDays(date, -6),
        addCalendarDays(date, 1),
      ).flatMap((day) => {
        const value = dailyWeights.get(day);
        return value === undefined ? [] : [value];
      });
      return { date, valueKg: values.length >= 2 ? mean(values) : null };
    });
}

export function buildProgressAnalytics({
  dates,
  timeZone,
  measurements,
  goal,
  targets,
  foodLogs,
  workouts,
}: {
  dates: string[];
  timeZone: string;
  measurements: ProgressMeasurement[];
  goal: ProgressGoal | null;
  targets: ProgressTarget[];
  foodLogs: ProgressFoodLog[];
  workouts: WorkoutWithExercises[];
}): ProgressAnalytics {
  const firstDate = dates[0] ?? null;
  const lastDate = dates.at(-1) ?? null;
  const inRangeMeasurements = measurements.filter(
    (measurement) =>
      measurement.localDate >= (firstDate ?? measurement.localDate) &&
      measurement.localDate <= (lastDate ?? measurement.localDate),
  );
  const sortedMeasurements = [...inRangeMeasurements].sort(
    (left, right) => Date.parse(left.measured_at) - Date.parse(right.measured_at),
  );
  const weights = sortedMeasurements.filter(
    (measurement) => measurement.measurement_type === "weight",
  );
  const firstWeight = weights[0]?.value ?? null;
  const currentWeight = weights.at(-1)?.value ?? null;
  const workoutsInRange = validWorkouts(workouts).filter((workout) => {
    const date = getLocalDateForTimeZone(
      new Date(workout.completed_at!),
      workout.timezone || timeZone,
    );
    return date >= (firstDate ?? date) && date <= (lastDate ?? date);
  });
  const workoutSummary = summarizeWorkouts(workoutsInRange);
  const foodByDate = new Map<string, ProgressFoodLog[]>();
  for (const log of foodLogs) {
    const records = foodByDate.get(log.local_date) ?? [];
    records.push(log);
    foodByDate.set(log.local_date, records);
  }
  const nutritionDays = dates.map<ProgressNutritionDay>((date) => {
    const logs = foodByDate.get(date) ?? [];
    const totals = summarizeFoodLogs(logs).daily;
    const target = effectiveTargetForDate(date, timeZone, targets);
    return {
      date,
      hasLogs: logs.length > 0,
      hasEstimatedCalories: logs.some(
        (log) => log.source === "ai_estimated" || log.source === "user_estimated",
      ),
      calories:
        logs.length > 0 && !totals.incomplete.calories
          ? totals.values.calories
          : null,
      proteinG:
        logs.length > 0 && !totals.incomplete.proteinG
          ? totals.values.proteinG
          : null,
      carbohydratesG:
        logs.length > 0 && !totals.incomplete.carbohydratesG
          ? totals.values.carbohydratesG
          : null,
      fatG:
        logs.length > 0 && !totals.incomplete.fatG
          ? totals.values.fatG
          : null,
      targetCalories: target?.calories ?? null,
      targetProteinG: target?.protein_g ?? null,
    };
  });
  const loggedDays = nutritionDays.filter((day) => day.hasLogs);
  const adherenceDays = loggedDays.filter(
    (day) =>
      day.calories !== null &&
      day.targetCalories !== null &&
      day.targetCalories > 0,
  );
  const adherentDays = adherenceDays.filter(
    (day) =>
      day.calories! >= day.targetCalories! * 0.9 &&
      day.calories! <= day.targetCalories! * 1.1,
  );
  const proteinTargetDays = loggedDays.filter(
    (day) =>
      day.proteinG !== null &&
      day.targetProteinG !== null &&
      day.targetProteinG > 0,
  );
  const proteinTargetDaysMet = proteinTargetDays.filter(
    (day) => day.proteinG! >= day.targetProteinG! * 0.9,
  );

  const workoutCountByDate = new Map<string, number>();
  const workoutVolumeByDate = new Map<string, number>();
  const muscleSessions = new Map<MuscleGroup, Map<string, MuscleTrainingSession>>();
  const secondaryMuscleSessions = new Map<
    MuscleGroup,
    Map<string, SecondaryMuscleTraining["sessions"][number]>
  >();
  const exerciseSessionsByKey = new Map<
    string,
    { name: string; workoutIds: Set<string> }
  >();
  const workingProgressByWorkoutAndExercise = new Map<
    string,
    {
      key: string;
      name: string;
      date: string;
      loadsLb: number[];
      volumeLbReps: number;
      repetitions: number;
    }
  >();
  for (const workout of workoutsInRange) {
    const date = getLocalDateForTimeZone(
      new Date(workout.completed_at!),
      workout.timezone || timeZone,
    );
    workoutCountByDate.set(date, (workoutCountByDate.get(date) ?? 0) + 1);
    const volume = summarizeWorkouts([workout]).externalLoadVolumeLb;
    workoutVolumeByDate.set(
      date,
      (workoutVolumeByDate.get(date) ?? 0) + volume,
    );
    for (const exercise of workout.exercises) {
      if (exercise.sets.length) {
        const muscle = exercise.primary_muscle_snapshot;
        const sessions = muscleSessions.get(muscle) ?? new Map();
        const session = sessions.get(workout.id) ?? {
          date,
          workoutId: workout.id,
          workoutName: workout.name,
          sets: 0,
          volumeLbReps: 0,
        };
        session.sets += exercise.sets.length;
        for (const set of exercise.sets) {
          session.volumeLbReps += (set.load_lb ?? 0) * set.repetitions;
        }
        sessions.set(workout.id, session);
        muscleSessions.set(muscle, sessions);
        for (const secondary of new Set(exercise.secondary_muscles_snapshot ?? [])) {
          if (secondary === muscle) continue;
          const exposures = secondaryMuscleSessions.get(secondary) ?? new Map();
          const exposure = exposures.get(workout.id) ?? {
            date,
            workoutId: workout.id,
            workoutName: workout.name,
            sets: 0,
          };
          exposure.sets += exercise.sets.length;
          exposures.set(workout.id, exposure);
          secondaryMuscleSessions.set(secondary, exposures);
        }
      }
      const key =
        exercise.exercise_library_id ??
        exercise.custom_exercise_id ??
        exercise.id;
      const exerciseSessions = exerciseSessionsByKey.get(key) ?? {
        name: exercise.exercise_name_snapshot,
        workoutIds: new Set<string>(),
      };
      if (exercise.sets.some((set) => set.completed)) {
        exerciseSessions.workoutIds.add(workout.id);
      }
      exerciseSessionsByKey.set(key, exerciseSessions);

      const workingSets = exercise.sets.filter(
        (set) =>
          set.completed &&
          set.set_type === "working" &&
          isValidSet(set),
      );
      if (!workingSets.length) continue;
      const progressKey = `${workout.id}:${key}`;
      const progress = workingProgressByWorkoutAndExercise.get(progressKey) ?? {
        key,
        name: exercise.exercise_name_snapshot,
        date,
        loadsLb: [],
        volumeLbReps: 0,
        repetitions: 0,
      };
      for (const set of workingSets) {
        if (set.load_lb !== null) {
          progress.repetitions += set.repetitions;
          progress.loadsLb.push(set.load_lb);
          progress.volumeLbReps += set.load_lb * set.repetitions;
        }
      }
      workingProgressByWorkoutAndExercise.set(progressKey, progress);
    }
  }

  const workingProgress = [...workingProgressByWorkoutAndExercise.values()]
    .sort((left, right) => Date.parse(left.date) - Date.parse(right.date))
    .map((progress) => ({
      key: progress.key,
      name: progress.name,
      date: progress.date,
      bestLoadLb:
        progress.loadsLb.length > 0 ? Math.max(...progress.loadsLb) : null,
      volumeLbReps: progress.volumeLbReps,
      repetitions: progress.repetitions,
    }));
  const workingBestByExercise = new Map<string, number>();
  for (const progress of workingProgress) {
    if (progress.bestLoadLb === null) continue;
    workingBestByExercise.set(
      progress.key,
      Math.max(
        workingBestByExercise.get(progress.key) ?? 0,
        progress.bestLoadLb,
      ),
    );
  }
  const weeklyCounts: ProgressAnalytics["workouts"]["weeklyCounts"] = [];
  for (let index = 0; index < dates.length; index += 7) {
    const weekDates = dates.slice(index, index + 7);
    weeklyCounts.push({
      weekStart: weekDates[0]!,
      count: weekDates.reduce(
        (total, date) => total + (workoutCountByDate.get(date) ?? 0),
        0,
      ),
    });
  }
  const daysInRange = Math.max(1, dates.length);
  const waist = sortedMeasurements.filter(
    (measurement) => measurement.measurement_type === "waist",
  );
  const bodyFat = sortedMeasurements.filter(
    (measurement) => measurement.measurement_type === "body_fat",
  );
  const measurementChange = (entries: ProgressMeasurement[]) => ({
    current: entries.at(-1)?.value ?? null,
    change:
      entries.length > 1
        ? entries.at(-1)!.value - entries[0]!.value
        : null,
  });
  const waistChange = measurementChange(waist);
  const bodyFatChange = measurementChange(bodyFat);
  const goalMetricsValue = goalMetrics(goal, currentWeight);
  const checkInsById = new Map<string, ProgressMeasurement[]>();
  const legacyMeasurements: ProgressMeasurement[] = [];
  for (const measurement of sortedMeasurements) {
    if (measurement.check_in_id) {
      const entries = checkInsById.get(measurement.check_in_id) ?? [];
      entries.push(measurement);
      checkInsById.set(measurement.check_in_id, entries);
    } else {
      legacyMeasurements.push(measurement);
    }
  }
  const checkIns: ProgressCheckin[] = [
    ...[...checkInsById.entries()].flatMap(([id, entries]) => {
      const weight = entries.find((entry) => entry.measurement_type === "weight");
      if (!weight) return [];
      return [{
        id,
        date: weight.check_in_date ?? weight.localDate,
        weightKg: weight.value,
        waistCm:
          entries.find((entry) => entry.measurement_type === "waist")?.value ??
          null,
        bodyFatPercent:
          entries.find((entry) => entry.measurement_type === "body_fat")?.value ??
          null,
        notes: weight.notes ?? "",
        measuredAt: weight.measured_at,
        editable: true,
      }];
    }),
    ...legacyMeasurements.map((measurement) => ({
      id: `legacy:${measurement.id}`,
      date: measurement.localDate,
      weightKg:
        measurement.measurement_type === "weight" ? measurement.value : null,
      waistCm:
        measurement.measurement_type === "waist" ? measurement.value : null,
      bodyFatPercent:
        measurement.measurement_type === "body_fat" ? measurement.value : null,
      notes: "",
      measuredAt: measurement.measured_at,
      editable: false,
    })),
  ].sort(
    (left, right) =>
      right.date.localeCompare(left.date) ||
      right.measuredAt.localeCompare(left.measuredAt),
  );

  return {
    body: {
      measurements: sortedMeasurements,
      checkIns,
      weightHistory: weights.map((measurement) => ({
        date: measurement.localDate,
        valueKg: measurement.value,
      })),
      startingWeightKg: firstWeight,
      currentWeightKg: currentWeight,
      weightChangeKg:
        weights.length > 1 && firstWeight !== null && currentWeight !== null
          ? currentWeight - firstWeight
          : null,
      latestMeasurements: {
        waist: { ...waistChange, unit: "cm" },
        body_fat: { ...bodyFatChange, unit: "percent" },
      },
      checkInCount: new Set(
        sortedMeasurements.flatMap((measurement) =>
          measurement.check_in_id ? [measurement.check_in_id] : [],
        ),
      ).size,
    },
    workouts: {
      completed: workoutSummary.workoutsCompleted,
      sets: workoutSummary.completedSets,
      repetitions: workoutSummary.repetitions,
      volumeLbReps: workoutSummary.externalLoadVolumeLb,
      bodyweightSets: workoutSummary.bodyweightSets,
      frequencyPerWeek:
        (workoutSummary.workoutsCompleted / daysInRange) * 7,
      averageVolumeLbRepsPerWorkout:
        workoutSummary.workoutsCompleted > 0
          ? workoutSummary.externalLoadVolumeLb /
            workoutSummary.workoutsCompleted
          : null,
      daily: dates.map((date) => ({
        date,
        count: workoutCountByDate.get(date) ?? 0,
        volumeLbReps: workoutVolumeByDate.get(date) ?? 0,
      })),
      weeklyCounts,
      muscleTraining: [...muscleSessions].map(([muscle, sessions]) => ({
        muscle,
        sessions: [...sessions.values()].sort((left, right) =>
          right.date.localeCompare(left.date),
        ),
      })),
      secondaryMuscleTraining: [...secondaryMuscleSessions].map(([muscle, sessions]) => ({
        muscle,
        sessions: [...sessions.values()].sort((left, right) =>
          right.date.localeCompare(left.date),
        ),
      })),
      mostFrequentExercises: [...exerciseSessionsByKey.entries()]
        .map(([key, value]) => ({
          key,
          name: value.name,
          sessions: value.workoutIds.size,
        }))
        .filter((exercise) => exercise.sessions > 0)
        .sort(
          (left, right) =>
            right.sessions - left.sessions || left.name.localeCompare(right.name),
        )
        .slice(0, 5),
      personalRecords: [...workingBestByExercise.entries()]
        .map(([key, loadLb]) => ({
          name:
            workingProgress.find((point) => point.key === key)?.name ?? key,
          loadLb,
        }))
        .sort((left, right) => right.loadLb - left.loadLb),
      exerciseSessions: workingProgress.length,
      progression: workingProgress,
    },
    nutrition: {
      days: nutritionDays,
      averages: {
        calories: mean(
          loggedDays.flatMap((day) =>
            day.calories === null ? [] : [day.calories],
          ),
        ),
        proteinG: mean(
          loggedDays.flatMap((day) =>
            day.proteinG === null ? [] : [day.proteinG],
          ),
        ),
        carbohydratesG: mean(
          loggedDays.flatMap((day) =>
            day.carbohydratesG === null ? [] : [day.carbohydratesG],
          ),
        ),
        fatG: mean(
          loggedDays.flatMap((day) =>
            day.fatG === null ? [] : [day.fatG],
          ),
        ),
      },
      averageDays: {
        calories: loggedDays.filter((day) => day.calories !== null).length,
        proteinG: loggedDays.filter((day) => day.proteinG !== null).length,
        carbohydratesG: loggedDays.filter(
          (day) => day.carbohydratesG !== null,
        ).length,
        fatG: loggedDays.filter((day) => day.fatG !== null).length,
      },
      adherencePercent:
        adherenceDays.length > 0
          ? (adherentDays.length / adherenceDays.length) * 100
          : null,
      adherenceDayCount: adherenceDays.length,
      proteinTargetPercent:
        proteinTargetDays.length > 0
          ? (proteinTargetDaysMet.length / proteinTargetDays.length) * 100
          : null,
      proteinTargetDayCount: proteinTargetDays.length,
    },
    goal: goalMetricsValue,
  };
}

export function getProgressUtcBounds(
  startDate: string | null,
  endDate: string,
  timeZone: string,
) {
  return {
    start: startDate
      ? getStartOfLocalDateUtc(startDate, timeZone).toISOString()
      : null,
    end: getStartOfLocalDateUtc(endDate, timeZone).toISOString(),
  };
}

export function getProgressWorkoutUtcBounds(
  startDate: string | null,
  endDate: string,
  timeZone: string,
) {
  // Saved workout zones can differ from the current profile zone by 26 hours.
  return getProgressUtcBounds(
    startDate ? addCalendarDays(startDate, -2) : null,
    addCalendarDays(endDate, 2),
    timeZone,
  );
}
