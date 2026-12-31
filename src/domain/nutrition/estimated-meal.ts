import { roundNutrition } from "@/domain/nutrition/calculations";
import type { NutritionUnit, Nutrients } from "@/domain/nutrition/types";

export type EstimateDisplayUnit = NutritionUnit | "oz" | "lb" | "fl oz";

const unitFactors: Record<EstimateDisplayUnit, number> = {
  g: 1,
  oz: 28.349523125,
  lb: 453.59237,
  ml: 1,
  "fl oz": 29.5735295625,
  serving: 1,
};

function unitDimension(unit: EstimateDisplayUnit) {
  if (unit === "g" || unit === "oz" || unit === "lb") return "mass";
  if (unit === "ml" || unit === "fl oz") return "volume";
  return "serving";
}

export function estimateQuantityToBasis(
  quantity: number,
  displayUnit: EstimateDisplayUnit,
  basisUnit: NutritionUnit,
) {
  if (
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    unitDimension(displayUnit) !== unitDimension(basisUnit)
  ) {
    throw new RangeError("The estimate quantity and unit are invalid.");
  }
  return roundNutrition(quantity * unitFactors[displayUnit]);
}

export function convertEstimateQuantity(
  quantity: number,
  from: EstimateDisplayUnit,
  to: EstimateDisplayUnit,
) {
  if (unitDimension(from) !== unitDimension(to)) {
    throw new RangeError("Only equivalent measurement units can be converted.");
  }
  const converted = (quantity * unitFactors[from]) / unitFactors[to];
  return Math.sign(converted) * roundNutrition(Math.abs(converted));
}

export function calculateEstimatedMealItem(
  nutrients: Nutrients,
  quantity: number,
  displayUnit: EstimateDisplayUnit,
  basisQuantity: number,
  basisUnit: NutritionUnit,
) {
  const canonicalQuantity = estimateQuantityToBasis(
    quantity,
    displayUnit,
    basisUnit,
  );
  if (
    !Number.isFinite(basisQuantity) ||
    basisQuantity <= 0 ||
    canonicalQuantity > 10000
  ) {
    throw new RangeError("The estimate amount is outside the supported range.");
  }
  const ratio = canonicalQuantity / basisQuantity;
  return Object.fromEntries(
    Object.entries(nutrients).map(([key, value]) => [
      key,
      value === null ? null : roundNutrition(value * ratio),
    ]),
  ) as Nutrients;
}

export function estimateBasisNutrition(
  nutrientsForQuantity: Nutrients,
  quantity: number,
  basisUnit: NutritionUnit,
) {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new RangeError("The estimate amount is invalid.");
  }
  const basisQuantity = basisUnit === "serving" ? 1 : 100;
  const scale = basisQuantity / quantity;
  return {
    basisQuantity,
    nutrients: Object.fromEntries(
      Object.entries(nutrientsForQuantity).map(([key, value]) => [
        key,
        value === null ? null : roundNutrition(value * scale),
      ]),
    ) as Nutrients,
  };
}
