"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { getAuthErrorMessage } from "@/features/auth/auth-errors";
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from "@/features/auth/schemas";
import {
  FormFeedback,
  PasswordField,
} from "@/features/auth/components/auth-fields";
import { SubmitButton } from "@/features/auth/components/submit-button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function ResetPasswordForm() {
  const router = useRouter();
  const [feedback, setFeedback] = useState("");
  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  async function onSubmit(values: ResetPasswordFormValues) {
    setFeedback("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({
        password: values.password,
      });
      if (error) {
        setFeedback(getAuthErrorMessage(error));
        return;
      }

      router.replace("/");
      router.refresh();
    } catch (error) {
      setFeedback(getAuthErrorMessage(error));
    }
  }

  return (
    <form className="space-y-5" onSubmit={form.handleSubmit(onSubmit)} noValidate>
      {feedback && <FormFeedback message={feedback} />}
      <fieldset disabled={form.formState.isSubmitting} className="m-0 min-w-0 space-y-5 border-0 p-0">
        <PasswordField
          registration={form.register("password")}
          error={form.formState.errors.password?.message}
          label="New password"
          autoComplete="new-password"
        />
        <PasswordField
          id="confirm-password"
          registration={form.register("confirmPassword")}
          error={form.formState.errors.confirmPassword?.message}
          label="Confirm new password"
          autoComplete="new-password"
        />
        <SubmitButton pending={form.formState.isSubmitting}>
          Update password
        </SubmitButton>
      </fieldset>
    </form>
  );
}
