"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { getAuthErrorMessage } from "@/features/auth/auth-errors";
import { loginSchema, type LoginFormValues } from "@/features/auth/schemas";
import {
  EmailField,
  FormFeedback,
  PasswordField,
} from "@/features/auth/components/auth-fields";
import { SubmitButton } from "@/features/auth/components/submit-button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function LoginForm({
  nextPath,
  initialError,
}: {
  nextPath: string;
  initialError?: string;
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState(
    initialError
      ? "We couldn’t verify that email link. Request a new one and try again."
      : "",
  );
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginFormValues) {
    setFeedback("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword(values);
      if (error) {
        setFeedback(getAuthErrorMessage(error));
        return;
      }

      router.replace(nextPath);
      router.refresh();
    } catch (error) {
      setFeedback(getAuthErrorMessage(error));
    }
  }

  return (
    <form className="space-y-5" onSubmit={form.handleSubmit(onSubmit)} noValidate>
      {feedback && <FormFeedback message={feedback} />}
      <EmailField
        registration={form.register("email")}
        error={form.formState.errors.email?.message}
      />
      <div className="space-y-2">
        <div className="flex justify-end">
          <Link
            href="/forgot-password"
            className="rounded text-xs font-medium text-midnight outline-none hover:underline focus-visible:ring-2 focus-visible:ring-midnight"
          >
            Forgot password?
          </Link>
        </div>
        <PasswordField
          registration={form.register("password")}
          error={form.formState.errors.password?.message}
          placeholder="Enter your password"
        />
      </div>
      <SubmitButton pending={form.formState.isSubmitting}>Sign in</SubmitButton>
      <p className="text-center text-sm text-slate-600">
        New to ATHLEAT?{" "}
        <Link
          href="/register"
          className="rounded font-semibold text-midnight outline-none hover:underline focus-visible:ring-2 focus-visible:ring-midnight"
        >
          Create an account
        </Link>
      </p>
    </form>
  );
}
