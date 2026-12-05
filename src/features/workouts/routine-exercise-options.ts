import type { ExerciseCategory, ExerciseEquipment } from "@/domain/workouts/types";

export type RoutineExerciseOption = {
  id: string;
  name: string;
  source: "library" | "custom";
  category: ExerciseCategory;
  equipment: ExerciseEquipment;
};

export function filterRoutineExerciseOptions(
  options: readonly RoutineExerciseOption[],
  selected: readonly { source: RoutineExerciseOption["source"]; exerciseId: string }[],
  filters: { search: string; category: string; equipment: string },
) {
  const search = filters.search.trim().toLowerCase();
  const selectedKeys = new Set(selected.map(({ source, exerciseId }) => `${source}:${exerciseId}`));
  return options.filter((option) =>
    option.name.toLowerCase().includes(search) &&
    (!filters.category || filters.category === option.category) &&
    (!filters.equipment || filters.equipment === option.equipment) &&
    !selectedKeys.has(`${option.source}:${option.id}`),
  );
}
