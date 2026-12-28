export default function AppLoading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto w-full max-w-6xl px-4 pb-10 pt-6 sm:px-7 sm:pt-9 lg:px-10"
    >
      <p role="status" className="text-sm font-medium text-muted-foreground">
        Loading your ATHLEAT page…
      </p>
      <div aria-hidden="true" className="mt-5 grid gap-4 xl:grid-cols-2">
        <div className="h-64 animate-pulse rounded-xl border border-border bg-card" />
        <div className="h-64 animate-pulse rounded-xl border border-border bg-card" />
        <div className="h-32 animate-pulse rounded-xl border border-border bg-card xl:col-span-2" />
      </div>
    </div>
  );
}
