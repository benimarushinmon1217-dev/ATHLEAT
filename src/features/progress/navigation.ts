import type { ProgressRange } from "@/domain/progress/analytics";

export const progressSections = [
  { value: "overview", label: "Overview" },
  { value: "body", label: "Body measurements" },
  { value: "nutrition", label: "Nutrition" },
  { value: "training", label: "Training" },
  { value: "goals", label: "Goals" },
  { value: "reports", label: "Reports" },
] as const;

export type ProgressView = (typeof progressSections)[number]["value"];

export const progressRanges = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "12m", label: "12 months" },
  { value: "all", label: "All time" },
] as const;

export function readProgressSelection(params: {
  view?: string | string[];
  range?: string | string[];
}): { view: ProgressView; range: ProgressRange } {
  const view = Array.isArray(params.view) ? params.view[0] : params.view;
  const range = Array.isArray(params.range) ? params.range[0] : params.range;
  return {
    view: progressSections.find((section) => section.value === view)?.value ?? "overview",
    range: progressRanges.find((option) => option.value === range)?.value ?? "30d",
  };
}

export function progressHref({ view, range }: { view: ProgressView; range: ProgressRange }) {
  const params = new URLSearchParams();
  if (view !== "overview") params.set("view", view);
  if (range !== "30d") params.set("range", range);
  const query = params.toString();
  return query ? `/progress?${query}` : "/progress";
}

export function progressCheckinHref(range: ProgressRange = "30d") {
  return `${progressHref({ view: "body", range })}#log-check-in`;
}
