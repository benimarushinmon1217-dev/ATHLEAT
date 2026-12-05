import { AuthPage } from "@/features/auth/components/auth-page";
import { LoginForm } from "@/features/auth/components/login-form";
import { getSafeNextPath } from "@/lib/auth/route-policy";

export const instant = false;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string }>;
}) {
  const params = await searchParams;
  const nextPath = getSafeNextPath(
    Array.isArray(params.next) ? params.next[0] : params.next,
  );

  return (
    <AuthPage
      eyebrow="Welcome back"
      title="Sign in to ATHLEAT"
      description="Pick up where you left off and keep your progress in view."
    >
      <LoginForm
        nextPath={nextPath ?? "/"}
        initialError={params.error}
      />
    </AuthPage>
  );
}
