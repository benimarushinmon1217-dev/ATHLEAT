"use client";

import { useState, type FormEvent } from "react";

const exportOptions = [
  ["account", "Account data (JSON)"],
  ["nutrition", "Nutrition history (CSV)"],
  ["workouts", "Workout sessions (CSV)"],
  ["weight", "Weight history (CSV)"],
] as const;
type ExportKind = (typeof exportOptions)[number][0];
type HistoryExportKind = Exclude<ExportKind, "account">;

const inputClass = "mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 focus-visible:ring-2 focus-visible:ring-ring";

export function AccountDownloadFeedback({ message }: { message: string }) {
  return <p role="alert" className="text-sm text-destructive">{message}</p>;
}

export function AccountExportDateRange({
  kind,
  pending,
}: {
  kind: HistoryExportKind;
  pending: boolean;
}) {
  return (
    <fieldset disabled={pending}>
      <legend className="text-sm font-medium">Date range (optional)</legend>
      <p className="mt-1 text-xs text-muted-foreground">
        {kind === "nutrition"
          ? "Enter both dates to filter by the date saved with each food entry."
          : kind === "weight"
            ? "Enter both dates to filter by the saved check-in date. Older entries use your profile timezone."
            : "Enter both dates to filter by workout start time in your profile timezone."}
      </p>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <label className="min-w-0 text-sm">From<input type="date" className={inputClass} name="from" /></label>
        <label className="min-w-0 text-sm">Through<input type="date" className={inputClass} name="to" /></label>
      </div>
    </fieldset>
  );
}

export function AccountDownloads() {
  const [kind, setKind] = useState<ExportKind>("account");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function download(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setMessage("");
    const search = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value) search.set(key, value);
    }
    try {
      const response = await fetch(`/api/account/export?${search}`);
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setMessage(typeof result?.error === "string" ? result.error : "Your download could not be prepared. Try again.");
        return;
      }
      const objectUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = response.headers.get("Content-Disposition")?.match(/filename="([a-z0-9.-]+)"/)?.[1]
        ?? (kind === "account" ? "athleat-account.json" : "athleat-history.csv");
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      setMessage("The download was interrupted. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mt-6 rounded-xl border border-border bg-card p-4 sm:p-5" aria-labelledby="account-export-title">
      <h2 id="account-export-title" className="text-lg font-semibold">Download your data</h2>
      <p className="mt-1 text-sm text-muted-foreground">Downloads are limited to 10,000 records or 16 MiB. For a large history, choose a CSV and filter by date.</p>
      <p className="mt-2 text-sm text-muted-foreground">
        Account JSON contains your profile, tracking data, and login email; it excludes your password, internal service records, and backups. Each CSV covers one history type. The Nutrition CSV is a summary of logged amounts and macros; it omits brand, detailed serving/nutrient-basis, source ID/attribution, and estimation metadata available in Account JSON. Workout CSVs include session summaries, not exercise or set details. Date filters apply only to CSVs.
      </p>
      <form onSubmit={download} className="mt-4 space-y-4">
        <label className="block text-sm font-medium">
          File
          <select name="kind" value={kind} disabled={pending} onChange={(event) => setKind(event.target.value as ExportKind)} className={inputClass}>
            {exportOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {kind !== "account" && (
          <AccountExportDateRange kind={kind} pending={pending} />
        )}
        <button type="submit" disabled={pending} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60">
          {pending ? "Preparing download…" : "Download"}
        </button>
        {message && <AccountDownloadFeedback message={message} />}
      </form>
    </section>
  );
}
