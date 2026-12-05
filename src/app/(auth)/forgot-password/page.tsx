import { AuthPage } from "@/features/auth/components/auth-page";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <AuthPage
      eyebrow="Account recovery"
      title="Reset your password"
      description="Enter the email address associated with your account and we’ll send a reset link."
    >
      <ForgotPasswordForm />
    </AuthPage>
  );
}
