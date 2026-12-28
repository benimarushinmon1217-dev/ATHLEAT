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
    <main className="auth-stage app-page-enter relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10 sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-36 -top-40 size-96 rounded-full border border-primary/10 sm:size-[34rem]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -left-36 size-[30rem] rounded-full border border-primary/10"
      />
      <div className="relative z-10 grid w-full max-w-5xl items-center gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(22rem,0.8fr)] lg:gap-10">
        <section className="relative hidden min-h-[38rem] flex-col justify-between overflow-hidden rounded-[2rem] bg-sidebar p-9 text-sidebar-foreground shadow-[0_30px_80px_-46px_rgba(11,20,36,0.72)] sm:p-11 lg:flex">
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full border border-sidebar-foreground/10" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-7 top-14 size-52 rounded-full border border-sidebar-primary/20" />
          <div className="relative z-10 flex items-center gap-3">
            <span className="app-brand-mark grid size-11 place-items-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
              <Activity aria-hidden="true" size={22} strokeWidth={2.4} />
            </span>
            <span className="text-lg font-bold tracking-[0.13em]">ATHLEAT</span>
          </div>

          <div className="relative z-10 max-w-md">
            <p className="text-sm font-semibold text-sidebar-primary">Your daily rhythm</p>
            <h2 className="mt-3 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
              Food, training, progress.
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-6 text-sidebar-foreground/75">
              Keep the parts of your fitness routine together and easy to review.
            </p>
            <ul className="mt-8 grid gap-3 text-sm">
              {["Log meals and daily targets", "Record workouts and working sets", "Review your progress over time"].map((item) => (
                <li key={item} className="flex items-center gap-3 rounded-xl border border-sidebar-foreground/10 bg-sidebar-foreground/5 px-3 py-3">
                  <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-sidebar-primary shadow-[0_0_12px_color-mix(in_oklch,var(--sidebar-primary)_65%,transparent)]" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <p className="relative z-10 text-xs text-sidebar-foreground/65">
            Your progress, built on a foundation of your own.
          </p>
        </section>

        <div className="mx-auto w-full max-w-md">
          <Link
            href="/"
            className="app-brand-link mx-auto mb-6 inline-flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-electric focus-visible:ring-offset-2 lg:hidden"
          >
            <span className="app-brand-mark grid size-10 place-items-center rounded-xl bg-electric text-white">
              <Activity aria-hidden="true" size={21} strokeWidth={2.4} />
            </span>
            <span className="text-lg font-bold tracking-[0.13em] text-midnight">
              ATHLEAT
            </span>
          </Link>

          <section className="app-panel rounded-3xl border border-blue-100 bg-white p-6 sm:p-9">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-electric">
              {eyebrow}
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-midnight sm:text-3xl">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
            <div className="mt-7">{children}</div>
          </section>

          <p className="mt-5 text-center text-xs text-slate-500 lg:hidden">
            Your progress, built on a foundation of your own.
          </p>
        </div>
      </div>
    </main>
  );
}
