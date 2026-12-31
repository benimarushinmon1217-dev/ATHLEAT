import {
  getLoadInPounds,
  getLoadInUnit,
} from "@/domain/workouts/calculations";
import type { WeightUnit } from "@/domain/workouts/types";
import { roundTo } from "@/lib/units/conversions";

export function getRoutineLoadInput(loadLb: number | null, unit: WeightUnit) {
  if (loadLb === null || !Number.isFinite(loadLb) || loadLb < 0) return loadLb;
  return roundTo(getLoadInUnit(loadLb, unit), unit === "kg" ? 4 : 3);
}

export function routineLoadInputToPounds(
  load: number | null,
  unit: WeightUnit,
) {
  if (load === null || !Number.isFinite(load) || load < 0) {
    return load;
  }
  return getLoadInPounds(load, unit);
}

export function getRoutineLoadInputStep(unit: WeightUnit) {
  return unit === "kg" ? 0.0001 : 0.001;
}
