"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { getAuthErrorMessage } from "@/features/auth/auth-errors";
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from "@/features/auth/schemas";
import {
  EmailField,
  FormFeedback,
} from "@/features/auth/components/auth-fields";
import { SubmitButton } from "@/features/auth/components/submit-button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function ForgotPasswordForm() {
  const [feedback, setFeedback] = useState("");
  const [sent, setSent] = useState(false);
  const form = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotPasswordFormValues) {
    setFeedback("");
    setSent(false);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
      });

      if (error) {
        setFeedback(getAuthErrorMessage(error));
        return;
      }

      setSent(true);
    } catch (error) {
      setFeedback(getAuthErrorMessage(error));
    }
  }

  return (
    <form className="space-y-5" onSubmit={form.handleSubmit(onSubmit)} noValidate>
      {feedback && <FormFeedback message={feedback} />}
      {sent && (
        <FormFeedback
          kind="success"
          message="If an account matches that email, a password reset link is on its way."
        />
      )}
      <fieldset disabled={form.formState.isSubmitting} className="m-0 min-w-0 space-y-5 border-0 p-0">
        <EmailField
          registration={form.register("email")}
          error={form.formState.errors.email?.message}
        />
        <SubmitButton pending={form.formState.isSubmitting}>
          Send reset link
        </SubmitButton>
      </fieldset>
      <p className="text-center text-sm text-slate-600">
        Remember your password?{" "}
        <Link
          href="/login"
          className="rounded font-semibold text-midnight outline-none hover:underline focus-visible:ring-2 focus-visible:ring-midnight"
        >
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
