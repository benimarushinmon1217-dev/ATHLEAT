"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { getAuthErrorMessage } from "@/features/auth/auth-errors";
import {
  registerSchema,
  type RegisterFormValues,
} from "@/features/auth/schemas";
import {
  EmailField,
  FormFeedback,
  PasswordField,
} from "@/features/auth/components/auth-fields";
import { SubmitButton } from "@/features/auth/components/submit-button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function RegisterForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [feedback, setFeedback] = useState("");
  const [registered, setRegistered] = useState(false);
  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: "", password: "", confirmPassword: "" },
  });

  async function onSubmit(values: RegisterFormValues) {
    setFeedback("");
    setRegistered(false);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });

      if (error) {
        setFeedback(getAuthErrorMessage(error));
        return;
      }

      if (data.session) {
        router.replace(nextPath);
        router.refresh();
        return;
      }

      setRegistered(true);
    } catch (error) {
      setFeedback(getAuthErrorMessage(error));
    }
  }

  return (
    <form className="space-y-5" onSubmit={form.handleSubmit(onSubmit)} noValidate>
      {feedback && <FormFeedback message={feedback} />}
      {registered && (
        <FormFeedback
          kind="success"
          message="Your account is ready to verify. Check your inbox for the confirmation link."
        />
      )}
      <fieldset disabled={form.formState.isSubmitting} className="m-0 min-w-0 space-y-5 border-0 p-0">
        <EmailField
          registration={form.register("email")}
          error={form.formState.errors.email?.message}
        />
        <PasswordField
          registration={form.register("password")}
          error={form.formState.errors.password?.message}
          autoComplete="new-password"
        />
        <PasswordField
          id="confirm-password"
          label="Confirm password"
          registration={form.register("confirmPassword")}
          error={form.formState.errors.confirmPassword?.message}
          autoComplete="new-password"
        />
        <SubmitButton pending={form.formState.isSubmitting}>
          Create account
        </SubmitButton>
      </fieldset>
      <p className="text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link
          href="/login"
          className="rounded font-semibold text-midnight outline-none hover:underline focus-visible:ring-2 focus-visible:ring-midnight"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
