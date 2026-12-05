type Macros = { proteinG: number; carbohydratesG: number; fatG: number };
type MacroPercentages = { protein: number; carbohydrates: number; fat: number };

export function allocateMacroGrams(calories: number, percentages: MacroPercentages): Macros | null {
  const shares = [percentages.protein, percentages.carbohydrates, percentages.fat];
  if (
    !Number.isInteger(calories) || calories < 1000 || calories > 10000 ||
    shares.some((share) => !Number.isInteger(share) || share < 0 || share > 100) ||
    shares.reduce((total, share) => total + share, 0) !== 100
  ) return null;

  const grams = {
    proteinG: Math.round(calories * percentages.protein / 400),
    carbohydratesG: Math.round(calories * percentages.carbohydrates / 400),
    fatG: Math.round(calories * percentages.fat / 900),
  };
  return grams.proteinG <= 500 && grams.carbohydratesG <= 1000 && grams.fatG <= 500 ? grams : null;
}

export function getMacroPercentages(grams: Macros): MacroPercentages | null {
  const energy = [grams.proteinG * 4, grams.carbohydratesG * 4, grams.fatG * 9];
  if (energy.some((value) => !Number.isFinite(value) || value < 0)) return null;
  const total = energy.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return null;

  const shares = energy.map((value) => 100 * value / total);
  const rounded = shares.map(Math.floor);
  const remaining = 100 - rounded.reduce((sum, value) => sum + value, 0);
  const remainderOrder = shares.map((share, index) => ({ index, remainder: share - rounded[index] }))
    .sort((left, right) => right.remainder - left.remainder);
  for (const { index } of remainderOrder.slice(0, remaining)) rounded[index] += 1;
  return { protein: rounded[0], carbohydrates: rounded[1], fat: rounded[2] };
}
