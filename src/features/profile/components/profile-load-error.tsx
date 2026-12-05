import Link from "next/link";

export function ProfileLoadError({
  message,
  title = "We couldn’t load your profile",
  eyebrow = "Profile setup",
  helpText = "Make sure the profile and goals migrations have been applied in your Supabase project, then refresh this page.",
}: {
  message: string;
  title?: string;
  eyebrow?: string;
  helpText?: string;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-7">
      <section
        role="alert"
        className="rounded-2xl border border-red-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-destructive">
          {eyebrow}
        </p>
        <h1 className="mt-2 text-xl font-semibold text-midnight">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">{message}</p>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {helpText}
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex min-h-10 items-center rounded-xl bg-electric px-4 text-sm font-semibold text-white outline-none hover:bg-blue-600 focus-visible:ring-4 focus-visible:ring-electric/25"
        >
          Return to dashboard
        </Link>
      </section>
    </div>
  );
}
