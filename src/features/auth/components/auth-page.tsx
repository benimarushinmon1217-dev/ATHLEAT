import { Activity } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export function AuthPage({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10 sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-36 -top-40 size-96 rounded-full border border-blue-100 sm:size-[34rem]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -left-36 size-[30rem] rounded-full border border-blue-100/70"
      />
      <div className="relative z-10 w-full max-w-md">
        <Link
          href="/"
          className="mx-auto mb-7 inline-flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-electric focus-visible:ring-offset-2"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-electric text-white shadow-lg shadow-electric/20">
            <Activity aria-hidden="true" size={21} strokeWidth={2.4} />
          </span>
          <span className="text-lg font-bold tracking-[0.13em] text-midnight">
            ATHLEAT
          </span>
        </Link>

        <section className="rounded-3xl border border-blue-100 bg-white p-6 shadow-[0_24px_70px_-35px_rgba(11,20,36,0.28)] sm:p-9">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-electric">
            {eyebrow}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-midnight sm:text-3xl">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
          <div className="mt-7">{children}</div>
        </section>

        <p className="mt-6 text-center text-xs text-slate-500">
          Your progress, built on a foundation of your own.
        </p>
      </div>
    </main>
  );
}
