import { getLoadInUnit } from "@/domain/workouts/calculations";
import type { WeightUnit, WorkoutSetRecord } from "@/domain/workouts/types";
import { roundTo } from "@/lib/units/conversions";

export function getWorkoutSetInputLoad(loadLb: number | null, unit: WeightUnit) {
  return loadLb === null ? "" : String(roundTo(getLoadInUnit(loadLb, unit), 3));
}

export function readWorkoutSetForm(
  fields: FormData,
  set: Pick<WorkoutSetRecord, "id" | "updated_at" | "load_lb">,
  unit: WeightUnit,
  completed: boolean,
) {
  const load = fields.get("load");
  return {
    id: set.id,
    updatedAt: set.updated_at,
    repetitions: fields.get("repetitions"),
    load: load === getWorkoutSetInputLoad(set.load_lb, unit) ? undefined : load,
    unit,
    setType: fields.get("setType"),
    notes: fields.get("notes"),
    completed,
  };
}
