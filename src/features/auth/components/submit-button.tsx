"use client";

export function SubmitButton({
  pending,
  children,
}: {
  pending: boolean;
  children: string;
}) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-electric px-4 text-sm font-semibold text-white shadow-md shadow-electric/15 outline-none transition hover:bg-blue-600 focus-visible:ring-4 focus-visible:ring-electric/25 disabled:cursor-wait disabled:opacity-70"
    >
      {pending ? "Please wait…" : children}
    </button>
  );
}
