import { redirect } from "next/navigation";
import { connection } from "next/server";

import { AuthenticatedPageBoundary } from "@/components/layout/authenticated-page-boundary";
import { ProgressDashboard } from "@/features/progress/components/progress-dashboard";
import { ProfileLoadError } from "@/features/profile/components/profile-load-error";
import { loadProgressData } from "@/features/progress/data";
import { readProgressSelection } from "@/features/progress/navigation";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type ProgressPageProps = {
  searchParams: Promise<{ view?: string | string[]; range?: string | string[] }>;
};

export default function ProgressPage(props: ProgressPageProps) {
  return (
    <AuthenticatedPageBoundary>
      <ProgressContent {...props} />
    </AuthenticatedPageBoundary>
  );
}

async function ProgressContent({ searchParams }: ProgressPageProps) {
  await connection();
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=%2Fprogress");

  const { range, view } = readProgressSelection(await searchParams);
  const supabase = await createSupabaseServerClient();
  const result = await loadProgressData(supabase, user.id, range);
  if (result.profile && !result.profile.onboarding_completed_at) {
    redirect("/onboarding");
  }
  if (result.error || !result.profile || !result.analytics) {
    if (process.env.NODE_ENV === "development") {
      console.error("[progress] Failed to load analytics:", result.error);
    }
    return (
      <ProfileLoadError message="Progress data could not be loaded. Check your connection and confirm the required Supabase migrations are applied." />
    );
  }
  return (
    <ProgressDashboard
      analytics={result.analytics}
      goalTrend={result.goalTrend}
      profileMaintenanceCalories={result.profileMaintenanceCalories}
      reports={result.reports}
      comparisonAnalytics={result.comparisonAnalytics}
      range={range}
      view={view}
      preferredUnits={result.profile.preferred_units}
      today={result.today}
    />
  );
}
