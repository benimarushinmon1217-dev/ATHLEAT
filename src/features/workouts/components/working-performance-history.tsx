import { getLoadInUnit, getVolumeInUnit } from "@/domain/workouts/calculations";
import { getWorkingPerformance } from "@/domain/workouts/working-performance";
import { getLocalDateForTimeZone } from "@/lib/dates/local-date";
import type { WorkingSession } from "@/domain/workouts/progression";
import type { WeightUnit } from "@/domain/workouts/types";

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

export function WorkingPerformanceHistory({ sessions, unit }: { sessions: WorkingSession[]; unit: WeightUnit }) {
  if (!sessions.length) return <p className="mt-3 text-sm text-muted-foreground">No completed working sets in this period.</p>;

  const rows = getWorkingPerformance(sessions);
  const improvements = rows.filter(({ improvedSet }) => improvedSet).length;
  return (
    <details className="mt-4 border-t border-border pt-2 text-sm">
      <summary className="min-h-11 cursor-pointer py-2 font-medium text-foreground">
        Working-set history · {rows.length} session{rows.length === 1 ? "" : "s"}
      </summary>
      <p className="text-muted-foreground">
        Working sets in completed workouts. Volume sums load × reps. A heavier set or more reps at the same top load marks a new best within this period.
      </p>
      {improvements > 0 && (
        <p className="mt-2 text-sm font-medium text-foreground">{improvements} new period best{improvements === 1 ? "" : "s"}</p>
      )}
      <div role="region" aria-label="Working-set table" tabIndex={0} className="mt-3 overflow-x-auto focus-visible:outline-2 focus-visible:outline-ring">
        <table className="w-full min-w-[30rem] border-collapse text-left">
          <caption className="sr-only">Working-set performance by session</caption>
          <thead className="border-b border-border text-muted-foreground">
            <tr>
              <th scope="col" className="py-2 pr-3">Session</th>
              <th scope="col" className="py-2 pr-3">Sets / reps</th>
              <th scope="col" className="py-2 pr-3">Heaviest set</th>
              <th scope="col" className="py-2 pr-3">Volume</th>
              <th scope="col" className="py-2">Estimated 1RM</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice().reverse().map((row) => {
              const day = getLocalDateForTimeZone(new Date(row.completedAt), row.timezone);
              return (
                <tr key={row.workoutId} className="border-b border-border text-foreground">
                  <th scope="row" className="py-2 pr-3 font-medium"><time dateTime={day}>{day}</time></th>
                  <td className="py-2 pr-3">{row.setCount} / {row.repetitions}</td>
                  <td className="py-2 pr-3">
                    {row.heaviestSet
                      ? `${numberFormat.format(getLoadInUnit(row.heaviestSet.loadLb, unit))} ${unit} × ${row.heaviestSet.reps}`
                      : "No load recorded"}
                    {row.improvedSet && <span className="block text-xs font-semibold">New period best</span>}
                  </td>
                  <td className="py-2 pr-3">
                    {row.volumeLb === null ? "Unavailable" : `${numberFormat.format(getVolumeInUnit(row.volumeLb, unit))} ${unit}·reps`}
                  </td>
                  <td className="py-2">
                    {row.estimatedMaxLb === null ? "Unavailable" : `${numberFormat.format(getLoadInUnit(row.estimatedMaxLb, unit))} ${unit}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        The <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7739658/" className="underline underline-offset-2">Epley estimate</a> uses recorded sets of 2–10 reps with a positive external load. Use it to compare logged sessions. It is an estimate of strength, and its accuracy depends on the exercise and effort.
      </p>
    </details>
  );
}
