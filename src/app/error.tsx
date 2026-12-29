"use client";

import { Button } from "@/components/ui/button";

export default function ErrorBoundary({ retry }: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <main
      role="alert"
      className="mx-auto flex min-h-[70svh] w-full max-w-3xl items-center px-4 py-10 sm:px-7 lg:px-10"
    >
      <section className="app-panel w-full rounded-2xl border border-border bg-card p-6 text-card-foreground sm:p-8">
        <p className="text-sm font-medium text-muted-foreground">Page unavailable</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">ATHLEAT couldn’t load this page</h1>
        <p className="mt-2 max-w-prose text-sm leading-6 text-muted-foreground">
          We hit a problem while loading this page. Check your connection and retry. If you were saving something, confirm it appears before submitting again.
        </p>
        <Button onClick={retry} className="mt-5 min-h-11 px-4">Try again</Button>
      </section>
    </main>
  );
}
