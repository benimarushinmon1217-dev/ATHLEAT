"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

export function EmailField({
  registration,
  error,
}: {
  registration: UseFormRegisterReturn;
  error?: string;
}) {
  return (
    <div>
      <label
        htmlFor="email"
        className="mb-1.5 block text-sm font-medium text-midnight"
      >
        Email address
      </label>
      <input
        {...registration}
        id="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "email-error" : undefined}
        className="h-11 w-full rounded-xl border border-border bg-white px-3.5 text-sm text-midnight outline-none transition placeholder:text-slate-500 focus:border-midnight focus-visible:ring-2 focus-visible:ring-midnight aria-invalid:border-red-700"
        placeholder="you@example.com"
      />
      {error && (
        <p id="email-error" role="alert" className="mt-1.5 text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function PasswordField({
  registration,
  error,
  label = "Password",
  autoComplete = "current-password",
  id = "password",
  placeholder = "At least 8 characters",
}: {
  registration: UseFormRegisterReturn;
  error?: string;
  label?: string;
  autoComplete?: string;
  id?: string;
  placeholder?: string;
}) {
  const [visible, setVisible] = useState(false);
  const errorId = `${id}-error`;

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-midnight"
      >
        {label}
      </label>
      <div className="relative">
        <input
          {...registration}
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className="h-11 w-full rounded-xl border border-border bg-white px-3.5 pr-12 text-sm text-midnight outline-none transition placeholder:text-slate-500 focus:border-midnight focus-visible:ring-2 focus-visible:ring-midnight aria-invalid:border-red-700"
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-r-xl text-slate-600 outline-none hover:text-midnight focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-midnight"
        >
          {visible ? (
            <EyeOff aria-hidden="true" size={17} />
          ) : (
            <Eye aria-hidden="true" size={17} />
          )}
        </button>
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function FormFeedback({
  message,
  kind = "error",
}: {
  message: string;
  kind?: "error" | "success";
}) {
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      aria-live={kind === "error" ? "assertive" : "polite"}
      className={`rounded-xl border px-3.5 py-3 text-sm leading-5 ${
        kind === "error"
          ? "border-red-200 bg-red-50 text-red-800"
          : "border-blue-200 bg-ice/60 text-deep-ocean"
      }`}
    >
      {message}
    </p>
  );
}
