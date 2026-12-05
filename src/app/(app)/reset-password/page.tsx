import { AuthPage } from "@/features/auth/components/auth-page";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

export default function ResetPasswordPage() {
  return (
    <AuthPage
      eyebrow="Account recovery"
      title="Choose a new password"
      description="Set a new password for your ATHLEAT account."
    >
      <ResetPasswordForm />
    </AuthPage>
  );
}
