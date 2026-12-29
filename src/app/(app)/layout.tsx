import { AppShell } from "@/components/layout/app-shell";
import { AuthenticatedPageBoundary } from "@/components/layout/authenticated-page-boundary";
import { AuthPage } from "@/features/auth/components/auth-page";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { readSupabasePublicEnv } from "@/lib/env";
import { redirect } from "next/navigation";

export const instant = false;

export default async function AuthenticatedAppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const env = readSupabasePublicEnv();

  if (!env.configured) {
    const message = env.error
      ? `Check the Supabase public configuration: ${env.error}`
      : `Add ${env.missing.join(" and ")} to .env.local, then restart the development server.`;

    return (
      <AuthPage
        eyebrow="Setup required"
        title="Connect your Supabase project"
        description="Authentication is ready to configure, but this workspace has no live Supabase credentials."
      >
        <div className="rounded-xl border border-blue-200 bg-ice/60 p-4 text-sm leading-6 text-deep-ocean">
          {message} Copy the values from your Supabase project’s Connect
          settings. See the Environment section in README.md.
        </div>
      </AuthPage>
    );
  }

  return (
    <AuthenticatedPageBoundary>
      <AuthenticatedAppShell>{children}</AuthenticatedAppShell>
    </AuthenticatedPageBoundary>
  );
}

async function AuthenticatedAppShell({ children }: { children: React.ReactNode }) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=%2F");
  return <AppShell>{children}</AppShell>;
}
