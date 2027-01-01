"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  deleteBodyProgressCheckin,
  saveBodyProgressCheckin,
} from "@/features/progress/checkin-actions";
import { runCheckinActionSafely } from "@/features/progress/checkin-action-safety";
import { createCheckinSchema } from "@/features/progress/checkin-schemas";
import type { ProgressCheckin } from "@/domain/progress/analytics";
import {
  centimetersToInches,
  kilogramsToWeight,
} from "@/lib/units/conversions";

type Props = {
  checkIns: ProgressCheckin[];
  today: string;
  preferredUnits: "metric" | "imperial";
  children: React.ReactNode;
};

type FormValues = {
  date: string;
  weight: string;
  waist: string;
  bodyFat: string;
  notes: string;
};

function emptyValues(today: string): FormValues {
  return { date: today, weight: "", waist: "", bodyFat: "", notes: "" };
}

function inputValues(
  checkIn: ProgressCheckin,
  preferredUnits: "metric" | "imperial",
): FormValues {
  const weight =
    checkIn.weightKg === null
      ? ""
      : kilogramsToWeight(checkIn.weightKg, preferredUnits).toFixed(3);
  const waist =
    checkIn.waistCm === null
      ? ""
      : (preferredUnits === "metric"
          ? checkIn.waistCm
          : centimetersToInches(checkIn.waistCm)
        ).toString();
  return {
    date: checkIn.date,
    weight,
    waist,
    bodyFat: checkIn.bodyFatPercent?.toString() ?? "",
    notes: checkIn.notes,
  };
}

function displayDate(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

function displayValue(value: number | null, unit: string) {
  return value === null
    ? "—"
    : `${value.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${unit}`;
}

export function CheckinManager({
  checkIns,
  today,
  preferredUnits,
  children,
}: Props) {
  const router = useRouter();
  const weightUnit = preferredUnits === "metric" ? "kg" : "lbs";
  const waistUnit = preferredUnits === "metric" ? "cm" : "in";
  const [isOpen, setIsOpen] = useState(false);
  const [editing, setEditing] = useState<ProgressCheckin | null>(null);
  const [values, setValues] = useState<FormValues>(() => emptyValues(today));
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isPending, setIsPending] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  function requestClose() {
    if (
      isPending ||
      (isOpen &&
        (values.date !== (editing?.date ?? today) ||
          values.weight !==
            (editing
              ? inputValues(editing, preferredUnits).weight
              : "") ||
          values.waist !==
            (editing
              ? inputValues(editing, preferredUnits).waist
              : "") ||
          values.bodyFat !==
            (editing?.bodyFatPercent?.toString() ?? "") ||
          values.notes !== (editing?.notes ?? "")) &&
        !window.confirm("Discard your unsaved check-in changes?")
      )
    ) {
      return;
    }
    setIsOpen(false);
    setEditing(null);
    setValues(emptyValues(today));
    setError("");
  }

  function startCreate() {
    setSuccess("");
    setEditing(null);
    setValues(emptyValues(today));
    setError("");
    setIsOpen(true);
  }

  function startEdit(checkIn: ProgressCheckin) {
    setSuccess("");
    setEditing(checkIn);
    setValues(inputValues(checkIn, preferredUnits));
    setError("");
    setIsOpen(true);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const parsed = createCheckinSchema(preferredUnits).safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Review the check-in details.");
      return;
    }
    setIsPending(true);
    const result = await runCheckinActionSafely(() =>
      saveBodyProgressCheckin(values, editing?.id),
    );
    setIsPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSuccess(editing ? "Check-in updated." : "Check-in saved.");
    setIsOpen(false);
    setEditing(null);
    setValues(emptyValues(today));
    router.refresh();
  }

  async function remove(checkIn: ProgressCheckin) {
    if (!window.confirm("Delete this check-in and its recorded measurements?")) {
      return;
    }
    setError("");
    setSuccess("");
    setIsPending(true);
    const result = await runCheckinActionSafely(() =>
      deleteBodyProgressCheckin({ checkInId: checkIn.id }),
    );
    setIsPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSuccess("Check-in deleted.");
    router.refresh();
  }

  function update(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-midnight">Measurement history</h3>
          <p className="mt-1 text-xs text-slate-600">
            Your check-ins are saved as dated records; optional measurements can
            be left blank.
          </p>
        </div>
        <button
          id="log-check-in"
          type="button"
          onClick={startCreate}
          className="min-h-11 scroll-mt-20 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Add check-in
        </button>
      </div>

      {success && (
        <p role="status" className="mt-3 text-sm font-medium text-emerald-700">
          {success}
        </p>
      )}
      {error && !isOpen && (
        <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="checkin-form-title"
        onCancel={(event) => {
          event.preventDefault();
          requestClose();
        }}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          );
          const first = focusable?.[0];
          const last = focusable?.[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
        className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-blue-100 bg-white p-5 shadow-xl backdrop:bg-midnight/50 sm:p-7"
      >
        <form onSubmit={submit}>
          <h3 id="checkin-form-title" className="text-xl font-semibold text-midnight">
            {editing ? "Edit check-in" : "Add Progress Check-in"}
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Weight is stored in kilograms; your saved unit preference is
            applied automatically.
          </p>
          <fieldset
            aria-label="Check-in measurements"
            disabled={isPending}
            className="mt-5 grid min-w-0 gap-4 border-0 p-0 sm:grid-cols-2"
          >
            <label className="text-sm font-medium text-deep-ocean">
              Check-in date
              <input
                type="date"
                required
                autoFocus
                max={today}
                value={values.date}
                onChange={(event) => update("date", event.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-blue-100 px-3 text-midnight"
              />
            </label>
            <label className="text-sm font-medium text-deep-ocean">
              Body weight ({weightUnit}) *
              <input
                type="number"
                required
                min={preferredUnits === "metric" ? "30" : "66.139"}
                max={preferredUnits === "metric" ? "350" : "771.618"}
                step="0.001"
                inputMode="decimal"
                value={values.weight}
                onChange={(event) => update("weight", event.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-blue-100 px-3 text-midnight"
              />
            </label>
            <label className="text-sm font-medium text-deep-ocean">
              Waist ({waistUnit})
              <input
                type="number"
                min={preferredUnits === "metric" ? "30" : "11.811024"}
                max={preferredUnits === "metric" ? "250" : "98.425197"}
                step={preferredUnits === "metric" ? "0.001" : "0.01"}
                inputMode="decimal"
                value={values.waist}
                onChange={(event) => update("waist", event.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-blue-100 px-3 text-midnight"
              />
            </label>
            <label className="text-sm font-medium text-deep-ocean">
              Body fat (%)
              <input
                type="number"
                min="2"
                max="75"
                step="0.001"
                inputMode="decimal"
                value={values.bodyFat}
                onChange={(event) => update("bodyFat", event.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-blue-100 px-3 text-midnight"
              />
            </label>
            <label className="text-sm font-medium text-deep-ocean sm:col-span-2">
              Notes
              <textarea
                maxLength={500}
                rows={3}
                value={values.notes}
                onChange={(event) => update("notes", event.target.value)}
                className="mt-1 w-full resize-y rounded-lg border border-blue-100 px-3 py-2 text-midnight"
              />
            </label>
          </fieldset>
          {error && (
            <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>
          )}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={requestClose}
              className="min-h-10 rounded-lg border border-blue-100 px-4 text-sm font-medium text-deep-ocean disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="min-h-10 rounded-lg bg-electric px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              {isPending ? "Saving…" : editing ? "Save changes" : "Save check-in"}
            </button>
          </div>
        </form>
      </dialog>

      {children}

      {checkIns.length === 0 ? (
        <p className="mt-4 rounded-xl bg-cloud p-5 text-sm text-slate-600">
          No measurements recorded in this date range. Add a check-in to start
          tracking body progress.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border border-blue-50">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="bg-cloud text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3">Date</th>
                <th scope="col" className="px-4 py-3">Weight</th>
                <th scope="col" className="px-4 py-3">Waist</th>
                <th scope="col" className="px-4 py-3">Body fat</th>
                <th scope="col" className="px-4 py-3">Notes</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blue-50">
              {checkIns.map((checkIn) => (
                <tr key={checkIn.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3 text-deep-ocean">
                    {displayDate(checkIn.date)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-midnight">
                    {checkIn.weightKg === null
                      ? "—"
                      : displayValue(
                          kilogramsToWeight(checkIn.weightKg, preferredUnits),
                          weightUnit,
                        )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-deep-ocean">
                    {displayValue(
                      checkIn.waistCm === null
                        ? null
                        : preferredUnits === "metric"
                          ? checkIn.waistCm
                          : centimetersToInches(checkIn.waistCm),
                      waistUnit,
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-deep-ocean">
                    {displayValue(checkIn.bodyFatPercent, "%")}
                  </td>
                  <td className="max-w-56 whitespace-pre-wrap px-4 py-3 text-deep-ocean">
                    {checkIn.notes || "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {checkIn.editable && (
                      <div className="flex justify-end gap-3">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => startEdit(checkIn)}
                          className="font-medium text-electric hover:underline disabled:opacity-60"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => void remove(checkIn)}
                          className="font-medium text-red-700 hover:underline disabled:opacity-60"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
