import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { loadProfileWizardData } from "@/features/profile/data";
import { profileRecordsToFormValues } from "@/features/profile/defaults";
import { ProfileLoadError } from "@/features/profile/components/profile-load-error";
import { ProfileWizard } from "@/features/profile/components/profile-wizard";

export default async function OnboardingPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=%2Fonboarding");

  const supabase = await createSupabaseServerClient();
  const result = await loadProfileWizardData(supabase, user.id);
  if (result.error) {
    return <ProfileLoadError message={result.error} />;
  }
  if (result.data.profile?.onboarding_completed_at) {
    redirect("/");
  }

  return (
    <ProfileWizard
      initialValues={profileRecordsToFormValues({
        profile: result.data.profile,
        currentWeightKg: result.data.currentWeightKg,
        goal: result.data.activeGoal,
        targets: result.data.activeTargets,
      })}
      hasSavedProfile={false}
      detectTimezone={!result.data.profile?.onboarding_completed_at}
    />
  );
}
