"use client";

import { useState } from "react";

import type { estimateRecordedMaintenance } from "@/domain/progress/maintenance";

const formatCalories = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

const unavailable = {
  profile_required: "Complete your profile and save an activity level to get a formula estimate.",
  weight_coverage: "Record weight on at least three separate days in each of the four weeks.",
  food_coverage: "All 28 days need calorie records with known values from the food data or custom food labels.",
  unstable_weight: "The weekly weight averages varied too much for this maintenance estimate.",
  inconsistent_intake: "The intake records varied substantially or differed substantially from the profile estimate.",
};

export function MaintenanceEstimate({
  result,
  formulaCalories,
  savedTarget,
}: {
  result: ReturnType<typeof estimateRecordedMaintenance>;
  formulaCalories: number | null;
  savedTarget: number | null;
}) {
  const [confirmed, setConfirmed] = useState(false);
  return (
    <section className="mt-5 space-y-3 rounded-xl border border-border p-4">
      <h3 className="font-semibold text-foreground">Estimated maintenance calories</h3>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Profile formula estimate</dt>
          <dd className="font-medium text-foreground">
            {formulaCalories === null ? "Unavailable" : `${formatCalories.format(formulaCalories)} kcal/day`}
          </dd>
          <dd className="mt-1 text-xs text-muted-foreground">
            Uses your saved age, height, starting weight, and activity level.
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Saved calorie target</dt>
          <dd className="font-medium text-foreground">
            {savedTarget === null ? "Unavailable" : `${formatCalories.format(savedTarget)} kcal/day`}
          </dd>
        </div>
      </dl>
      <p className="text-sm text-muted-foreground">
        When weekly weight averages stay close, average logged intake can approximate maintenance
        over that period. Logging accuracy, fluid changes, and activity changes affect the estimate.
        This estimate leaves your saved target in place.
      </p>
      {result.status === "available" ? (
        <>
          <label className="flex items-start gap-3 text-sm text-foreground">
            <input
              type="checkbox"
              className="mt-0.5 size-4 shrink-0 accent-primary"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            The records cover what I ate and drank on all 28 days, and my activity was typical.
          </label>
          {confirmed && (
            <div role="status" className="rounded-lg bg-cloud p-3 text-sm text-foreground">
              <p className="font-medium">
                From your records, about {formatCalories.format(result.caloriesPerDay)} kcal/day
              </p>
              <p className="mt-1 text-muted-foreground">
                Weekly logged averages were approximately{" "}
                {formatCalories.format(result.weeklyAverageRange[0])}–
                {formatCalories.format(result.weeklyAverageRange[1])} kcal/day.
              </p>
            </div>
          )}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{unavailable[result.status]}</p>
      )}
    </section>
  );
}
