import type { WorkoutWithExercises } from "./types";

function normalize(text: string) {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

export function filterWorkoutHistory(history: WorkoutWithExercises[], query: string) {
  const terms = normalize(query);
  if (!terms.length) return history;
  return history.filter((workout) => {
    const words = [workout.name, ...workout.exercises.map((exercise) => exercise.exercise_name_snapshot)]
      .flatMap(normalize);
    return terms.every((term) => words.some((word) => word.startsWith(term)));
  });
}
