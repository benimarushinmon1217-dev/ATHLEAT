import { AuthPage } from "@/features/auth/components/auth-page";
import { RegisterForm } from "@/features/auth/components/register-form";
import { getSafeNextPath } from "@/lib/auth/route-policy";

export const instant = false;

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const nextPath = getSafeNextPath(
    Array.isArray(params.next) ? params.next[0] : params.next,
  );

  return (
    <AuthPage
      eyebrow="Start with a strong foundation"
      title="Create your account"
      description="A single place for the work you put into your fitness journey."
    >
      <RegisterForm nextPath={nextPath ?? "/"} />
    </AuthPage>
  );
}
